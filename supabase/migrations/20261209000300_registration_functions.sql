-- Functions that change money, tickets, check-ins, roles and other protected data.
-- Each one is security definer, checks auth.uid() and the caller's role on the event, and says in
-- plain words what went wrong. Judge and gate calls are safe to retry.
--
-- A QR ticket works like this: the server (a Next.js server action) derives the token from a secret
-- and the ticket id, sends only sha256(token) here, and shows the token to the owner as a QR. The
-- database never sees or stores the token itself.

-- ---------------------------------------------------------------------------------------------
-- Throttle for the 6-digit event code
-- ---------------------------------------------------------------------------------------------

create table public.join_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.join_attempts (user_id, created_at);

create trigger set_updated_at before update on public.join_attempts
  for each row execute function public.set_updated_at();

alter table public.join_attempts enable row level security;
-- No policy and no grant: only the function below touches this table.

-- ---------------------------------------------------------------------------------------------
-- Sign-in follow-ups
-- ---------------------------------------------------------------------------------------------

-- Run after login: staff invites sent to this email now belong to this person.
create function public.claim_invites() returns integer
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  mail text := lower(coalesce((select auth.jwt()) ->> 'email', ''));
  claimed integer;
begin
  if uid is null then
    raise exception 'Log in to continue.' using errcode = '42501';
  end if;
  if mail = '' then
    return 0;
  end if;

  -- Already on the team under their account: the invite is not needed.
  delete from public.event_staff s
  where s.invited_email = mail and s.user_id is null
    and exists (select 1 from public.event_staff x where x.event_id = s.event_id and x.user_id = uid);

  update public.event_staff
  set user_id = uid, status = 'active'
  where invited_email = mail and user_id is null;
  get diagnostics claimed = row_count;
  return claimed;
end;
$$;

-- JDG-1: a judge joins with the 6-digit code. Returns the event id, or null if no event matches.
create function public.join_event_as_judge(p_code text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ev uuid;
begin
  if uid is null then
    raise exception 'Log in to join as a judge.' using errcode = '42501';
  end if;
  if (select count(*) from public.join_attempts where user_id = uid and created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'Too many tries. Wait a few minutes and try again.' using errcode = '54000';
  end if;
  insert into public.join_attempts (user_id) values (uid);

  select c.event_id into ev
  from public.event_codes c
  join public.events e on e.id = c.event_id
  where c.join_code = btrim(p_code) and e.status in ('published', 'live') and not e.hidden;

  if ev is null then
    return null;
  end if;

  insert into public.event_staff (event_id, user_id, role, status)
  values (ev, uid, 'judge', 'active')
  on conflict (event_id, user_id) do nothing;
  return ev;
end;
$$;

-- EVT-4: a new 6-digit code for the event. The old one stops working.
create function public.set_event_code(p_event uuid) returns text
language plpgsql security definer set search_path = public
as $$
declare
  code text;
  tries integer := 0;
begin
  if not private.is_event_team(p_event) then
    raise exception 'Only the organizer team can change the event code.' using errcode = '42501';
  end if;
  loop
    tries := tries + 1;
    code := lpad((abs(('x' || left(replace(gen_random_uuid()::text, '-', ''), 8))::bit(32)::bigint) % 900000 + 100000)::text, 6, '0');
    begin
      insert into public.event_codes (event_id, join_code) values (p_event, code)
      on conflict (event_id) do update set join_code = excluded.join_code;
      return code;
    exception when unique_violation then
      if tries >= 20 then
        raise exception 'Could not make a free code. Try again.';
      end if;
    end;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Roles: artists apply themselves, organizers and verification are decided by the super admin
-- ---------------------------------------------------------------------------------------------

create function public.become_artist() returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Log in to continue.' using errcode = '42501';
  end if;
  insert into public.user_roles (user_id, role) values (uid, 'artist') on conflict (user_id, role) do nothing;
end;
$$;

-- ADM-1
create function public.admin_decide_organizer(p_organizer uuid, p_status text, p_reason text default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  org public.organizers;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not private.is_super_admin() then
    raise exception 'Only the super admin can do this.' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'rejected', 'suspended') then
    raise exception 'Choose approve, reject or suspend.';
  end if;
  if p_status <> 'approved' and (reason is null or char_length(reason) > 140) then
    raise exception 'Give a reason of up to 140 characters. The organizer will see it.';
  end if;

  select * into org from public.organizers where id = p_organizer for update;
  if not found then
    raise exception 'We could not find this organizer.' using errcode = 'P0002';
  end if;

  update public.organizers
  set status = p_status, decision_reason = reason, decided_by = (select auth.uid()), decided_at = now()
  where id = p_organizer;

  if p_status = 'approved' then
    insert into public.user_roles (user_id, role) values (org.owner_id, 'organizer')
    on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles where user_id = org.owner_id and role = 'organizer';
  end if;
end;
$$;

-- ADM-2: hide or show an event or a profile. A reason is kept whenever something is hidden.
create function public.admin_set_hidden(p_kind text, p_id uuid, p_hidden boolean, p_reason text default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  changed integer;
begin
  if not private.is_super_admin() then
    raise exception 'Only the super admin can do this.' using errcode = '42501';
  end if;
  if p_hidden and (reason is null or char_length(reason) > 140) then
    raise exception 'Give a reason of up to 140 characters.';
  end if;

  if p_kind = 'event' then
    update public.events set hidden = p_hidden, hidden_reason = case when p_hidden then reason end where id = p_id;
  elsif p_kind = 'profile' then
    update public.profiles set hidden = p_hidden, hidden_reason = case when p_hidden then reason end where id = p_id;
  else
    raise exception 'Choose an event or a profile.';
  end if;
  get diagnostics changed = row_count;
  if changed = 0 then
    raise exception 'We could not find it.' using errcode = 'P0002';
  end if;

  insert into public.audit_log (actor_id, action, table_name, row_id, event_id, after)
  values (
    (select auth.uid()),
    case when p_hidden then 'hide' else 'show' end,
    case p_kind when 'event' then 'events' else 'profiles' end,
    p_id,
    case when p_kind = 'event' then p_id end,
    jsonb_build_object('reason', reason)
  );
end;
$$;

-- ADM-3
create function public.admin_set_artist_verified(p_user uuid, p_verified boolean) returns void
language plpgsql security definer set search_path = public
as $$
declare
  changed integer;
begin
  if not private.is_super_admin() then
    raise exception 'Only the super admin can do this.' using errcode = '42501';
  end if;
  update public.user_roles set verified = p_verified where user_id = p_user and role = 'artist';
  get diagnostics changed = row_count;
  if changed = 0 then
    raise exception 'This person has no artist profile.' using errcode = 'P0002';
  end if;
end;
$$;

-- ADM-4
create function public.platform_counts() returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if not private.is_super_admin() then
    raise exception 'Only the super admin can do this.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'events', (select count(*) from public.events where status <> 'draft'),
    'registrations', (select count(*) from public.entries where status not in ('cancelled', 'rejected')),
    'check_ins', (select count(*) from public.tickets where checked_in_at is not null)
  );
end;
$$;

-- PUB-4: the Talk to us form. A filled honeypot field is dropped without a word; the same phone
-- number can send three requests an hour.
create function public.submit_lead(
  p_name text,
  p_phone text,
  p_city text,
  p_organization text,
  p_event_type text,
  p_expected_date date,
  p_message text,
  p_website text default ''
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if coalesce(p_website, '') <> '' then
    return;
  end if;
  if (select count(*) from public.leads where phone = p_phone and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'We already have your request. We will call you soon.' using errcode = '54000';
  end if;
  insert into public.leads (name, phone, city, organization, event_type, expected_date, message)
  values (btrim(p_name), p_phone, btrim(p_city), btrim(coalesce(p_organization, '')), p_event_type, p_expected_date, btrim(coalesce(p_message, '')));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Crews (PRO-2, REG-2)
-- ---------------------------------------------------------------------------------------------

-- Always answers "sent", so it cannot be used to find out whose email has an account.
create function public.invite_crew_member(p_crew uuid, p_email text) returns text
language plpgsql security definer set search_path = public
as $$
declare
  target uuid;
begin
  if not private.is_crew_captain(p_crew) then
    raise exception 'Only the captain can invite members.' using errcode = '42501';
  end if;
  select id into target from auth.users where lower(email) = lower(btrim(p_email));
  if target is not null and target <> (select auth.uid()) then
    insert into public.crew_members (crew_id, user_id) values (p_crew, target)
    on conflict (crew_id, user_id) do nothing;
  end if;
  return 'sent';
end;
$$;

create function public.accept_crew_invite(p_crew uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  changed integer;
begin
  update public.crew_members set status = 'active'
  where crew_id = p_crew and user_id = (select auth.uid()) and status = 'invited';
  get diagnostics changed = row_count;
  if changed = 0 then
    raise exception 'There is no invite to accept.' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Registration (REG-1, REG-2)
-- ---------------------------------------------------------------------------------------------

-- Where to pay. Only for events that are open, so details are not handed out for drafts.
create function public.payment_details(p_category uuid) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'Log in to see how to pay.' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'payee', o.name,
    'upi_id', o.upi_id,
    'upi_qr_url', o.upi_qr_url,
    'bank', o.bank,
    'amount_paise', c.price_paise
  )
  into result
  from public.categories c
  join public.events e on e.id = c.event_id
  join public.organizers o on o.id = e.organizer_id
  where c.id = p_category and e.status in ('published', 'live') and not e.hidden;
  return result;
end;
$$;

-- A solo entry for one dancer, or a crew entry with a roster that matches the category.
create function public.register_entry(p_category uuid, p_crew uuid default null, p_roster uuid[] default '{}')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  cat public.categories;
  ev public.events;
  taken integer;
  roster uuid[];
  mate uuid;
  new_id uuid;
begin
  if uid is null then
    raise exception 'Log in to register.' using errcode = '42501';
  end if;

  -- Lock the category so two people cannot take the last seat together.
  select * into cat from public.categories where id = p_category for update;
  if not found then
    raise exception 'We could not find this category.' using errcode = 'P0002';
  end if;
  select * into ev from public.events where id = cat.event_id;
  if ev.status not in ('published', 'live') or ev.hidden then
    raise exception 'Registration is not open for this event.';
  end if;
  if now() >= cat.closes_at then
    raise exception 'Registration for this category has closed.';
  end if;
  select count(*) into taken from public.entries
  where category_id = cat.id and status not in ('cancelled', 'rejected', 'no_show');
  if taken >= cat.capacity then
    raise exception 'This category is full.';
  end if;

  if cat.entry_size = 1 then
    if p_crew is not null then
      raise exception 'This category is for one dancer.';
    end if;
    roster := array[uid];
    insert into public.entries (category_id, user_id, roster) values (cat.id, uid, roster) returning id into new_id;
  else
    if p_crew is null or not private.is_crew_captain(p_crew) then
      raise exception 'Only a crew captain can register a crew.' using errcode = '42501';
    end if;
    roster := array(select distinct x from unnest(p_roster) as x);
    if coalesce(array_length(roster, 1), 0) <> cat.entry_size then
      raise exception 'Pick exactly % dancers for this category.', cat.entry_size;
    end if;
    foreach mate in array roster loop
      if mate <> uid and not exists (
        select 1 from public.crew_members where crew_id = p_crew and user_id = mate and status = 'active'
      ) then
        raise exception 'Everyone on the roster must be an active member of the crew.';
      end if;
    end loop;
    insert into public.entries (category_id, crew_id, roster) values (cat.id, p_crew, roster) returning id into new_id;
  end if;

  return new_id;
exception when unique_violation then
  raise exception 'You are already registered in this category.';
end;
$$;

create function public.cancel_entry(p_entry uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ent public.entries;
  ev_status text;
begin
  select * into ent from public.entries where id = p_entry for update;
  if not found or not (
    ent.user_id = uid or (ent.crew_id is not null and private.is_crew_captain(ent.crew_id))
  ) then
    raise exception 'We could not find your entry.' using errcode = 'P0002';
  end if;
  select e.status into ev_status
  from public.events e join public.categories c on c.event_id = e.id where c.id = ent.category_id;
  if ent.status not in ('pending_payment', 'pending_review', 'approved') or ev_status not in ('published') then
    raise exception 'This entry can no longer be cancelled.';
  end if;
  update public.entries set status = 'cancelled' where id = p_entry;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Payment and ticket (PAY-1, PAY-2, TIX-1)
-- ---------------------------------------------------------------------------------------------

create function public.submit_payment(p_entry uuid, p_utr text, p_proof_path text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ent public.entries;
  cat public.categories;
  ev_status text;
  new_id uuid;
begin
  select * into ent from public.entries where id = p_entry for update;
  if not found or not (
    ent.user_id = uid or (ent.crew_id is not null and private.is_crew_captain(ent.crew_id))
  ) then
    raise exception 'We could not find your entry.' using errcode = 'P0002';
  end if;
  if ent.status <> 'pending_payment' then
    raise exception 'This entry is not waiting for a payment.';
  end if;
  select * into cat from public.categories where id = ent.category_id;
  select status into ev_status from public.events where id = cat.event_id;
  if ev_status not in ('published', 'live') then
    raise exception 'This event is not taking payments.';
  end if;
  if cat.price_paise = 0 then
    raise exception 'This category is free. No payment is needed.';
  end if;
  if p_utr !~ '^[0-9]{12}$' then
    raise exception 'Enter the 12-digit UTR from your UPI app.';
  end if;
  -- The screenshot sits in a folder named after the entry, which is what the storage policy checks.
  if char_length(p_proof_path) > 200 or p_proof_path not like (p_entry::text || '/%') then
    raise exception 'Upload the payment screenshot again.';
  end if;

  insert into public.payments (entry_id, amount_paise, utr, proof_path)
  values (p_entry, cat.price_paise, p_utr, p_proof_path)
  returning id into new_id;
  update public.entries set status = 'pending_review' where id = p_entry;
  return new_id;
end;
$$;

-- Approving issues the ticket in the same step. Safe to repeat: a second call returns the same ticket.
create function public.approve_payment(p_payment uuid, p_ticket uuid, p_token_hash text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  pay public.payments;
  ticket_id uuid;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then
    raise exception 'We could not find this payment.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(private.event_of_entry(pay.entry_id), array['approver']) then
    raise exception 'You cannot approve payments for this event.' using errcode = '42501';
  end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'The ticket code is not valid. Try again.';
  end if;

  if pay.status = 'approved' then
    select id into ticket_id from public.tickets where entry_id = pay.entry_id;
    return ticket_id;
  end if;
  if pay.status <> 'submitted' then
    raise exception 'This payment was already %.', pay.status;
  end if;

  update public.payments set status = 'approved', reviewed_by = uid, reviewed_at = now() where id = p_payment;
  update public.entries set status = 'approved' where id = pay.entry_id;
  insert into public.tickets (id, entry_id, token_hash) values (p_ticket, pay.entry_id, p_token_hash)
  on conflict (entry_id) do nothing;
  select id into ticket_id from public.tickets where entry_id = pay.entry_id;
  return ticket_id;
end;
$$;

-- A rejected payment goes back to the dancer with the reason, and can be uploaded again.
create function public.reject_payment(p_payment uuid, p_reason text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  pay public.payments;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then
    raise exception 'We could not find this payment.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(private.event_of_entry(pay.entry_id), array['approver']) then
    raise exception 'You cannot reject payments for this event.' using errcode = '42501';
  end if;
  if reason is null or char_length(reason) > 140 then
    raise exception 'Give a reason of up to 140 characters. The dancer will see it.';
  end if;
  if pay.status = 'rejected' then
    return;
  end if;
  if pay.status <> 'submitted' then
    raise exception 'This payment was already %.', pay.status;
  end if;

  update public.payments set status = 'rejected', reject_reason = reason, reviewed_by = uid, reviewed_at = now()
  where id = p_payment;
  update public.entries set status = 'pending_payment' where id = pay.entry_id;
end;
$$;

-- The 3-second undo after a decision. Only the person who decided can undo, within 30 seconds, and
-- an approval cannot be undone once the ticket has been scanned.
create function public.undo_payment_decision(p_payment uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  pay public.payments;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then
    raise exception 'We could not find this payment.' using errcode = 'P0002';
  end if;
  if not private.has_event_role(private.event_of_entry(pay.entry_id), array['approver']) then
    raise exception 'You cannot change payments for this event.' using errcode = '42501';
  end if;
  if pay.status = 'submitted' then
    return;
  end if;
  if pay.reviewed_by is distinct from uid or pay.reviewed_at < now() - interval '30 seconds' then
    raise exception 'It is too late to undo this.';
  end if;
  if exists (select 1 from public.tickets where entry_id = pay.entry_id and checked_in_at is not null) then
    raise exception 'The ticket was already scanned.';
  end if;

  delete from public.tickets where entry_id = pay.entry_id;
  update public.payments set status = 'submitted', reviewed_by = null, reviewed_at = null, reject_reason = null
  where id = p_payment;
  update public.entries set status = 'pending_review' where id = pay.entry_id;
end;
$$;

-- A free category: no payment, the ticket is issued on the spot.
create function public.issue_free_ticket(p_entry uuid, p_ticket uuid, p_token_hash text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ent public.entries;
  price integer;
  ticket_id uuid;
begin
  select * into ent from public.entries where id = p_entry for update;
  if not found or not (
    ent.user_id = uid or (ent.crew_id is not null and private.is_crew_captain(ent.crew_id))
  ) then
    raise exception 'We could not find your entry.' using errcode = 'P0002';
  end if;
  select price_paise into price from public.categories where id = ent.category_id;
  if price <> 0 then
    raise exception 'This category needs a payment.';
  end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'The ticket code is not valid. Try again.';
  end if;
  if ent.status = 'pending_payment' then
    update public.entries set status = 'approved' where id = p_entry;
    insert into public.tickets (id, entry_id, token_hash) values (p_ticket, p_entry, p_token_hash)
    on conflict (entry_id) do nothing;
  elsif ent.status <> 'approved' then
    raise exception 'This entry cannot get a ticket.';
  end if;
  select id into ticket_id from public.tickets where entry_id = p_entry;
  return ticket_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Gate (TIX-2, TIX-3)
-- ---------------------------------------------------------------------------------------------

-- result is one of: valid, already, not_approved, wrong_event, invalid. A scan never changes a
-- ticket that was already used, so scanning the same code twice is harmless.
create function public.check_in(p_event uuid, p_token_hash text) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  rec record;
  stamped timestamptz;
begin
  if not private.has_event_role(p_event, array['gate']) then
    raise exception 'You are not on the gate team for this event.' using errcode = '42501';
  end if;

  select t.id, t.checked_in_at, e.status, c.event_id, c.name as category, coalesce(p.name, cr.name) as who
  into rec
  from public.tickets t
  join public.entries e on e.id = t.entry_id
  join public.categories c on c.id = e.category_id
  left join public.profiles p on p.id = e.user_id
  left join public.crews cr on cr.id = e.crew_id
  where t.token_hash = p_token_hash;

  if not found then
    return jsonb_build_object('result', 'invalid');
  end if;
  if rec.event_id <> p_event then
    return jsonb_build_object('result', 'wrong_event');
  end if;
  if rec.status <> 'approved' then
    return jsonb_build_object('result', 'not_approved', 'name', rec.who, 'category', rec.category);
  end if;

  update public.tickets set checked_in_at = now(), checked_in_by = uid
  where id = rec.id and checked_in_at is null
  returning checked_in_at into stamped;

  if stamped is null then
    select checked_in_at into stamped from public.tickets where id = rec.id;
    return jsonb_build_object('result', 'already', 'name', rec.who, 'category', rec.category, 'at', stamped);
  end if;
  return jsonb_build_object('result', 'valid', 'name', rec.who, 'category', rec.category, 'at', stamped);
end;
$$;

-- Scans made offline, sent later: [{"token_hash": "...", "scanned_at": "2026-12-26T09:14:00Z"}].
-- If a ticket was scanned on two phones, the earliest scan wins.
create function public.sync_check_ins(p_event uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  item jsonb;
  applied integer := 0;
  skipped integer := 0;
  scanned timestamptz;
  changed integer;
begin
  if not private.has_event_role(p_event, array['gate']) then
    raise exception 'You are not on the gate team for this event.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then
    raise exception 'Send up to 500 scans at a time.';
  end if;

  for item in select * from jsonb_array_elements(p_items) loop
    begin
      scanned := least((item ->> 'scanned_at')::timestamptz, now());
    exception when others then
      skipped := skipped + 1;
      continue;
    end;
    update public.tickets t
    set checked_in_at = least(coalesce(t.checked_in_at, scanned), scanned),
        checked_in_by = case when t.checked_in_at is null or scanned < t.checked_in_at then uid else t.checked_in_by end
    from public.entries e, public.categories c
    where t.token_hash = (item ->> 'token_hash')
      and e.id = t.entry_id and c.id = e.category_id and c.event_id = p_event
      and e.status = 'approved'
      and (t.checked_in_at is null or scanned < t.checked_in_at);
    get diagnostics changed = row_count;
    if changed > 0 then
      applied := applied + 1;
    else
      skipped := skipped + 1;
    end if;
  end loop;

  return jsonb_build_object('applied', applied, 'skipped', skipped);
end;
$$;

create function public.undo_check_in(p_event uuid, p_token_hash text) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not private.has_event_role(p_event, array['gate']) then
    raise exception 'You are not on the gate team for this event.' using errcode = '42501';
  end if;
  update public.tickets t
  set checked_in_at = null, checked_in_by = null
  from public.entries e, public.categories c
  where t.token_hash = p_token_hash and e.id = t.entry_id and c.id = e.category_id and c.event_id = p_event;
end;
$$;

-- The list the gate downloads to check tickets with no network.
create function public.gate_list(p_event uuid)
returns table (token_hash text, name text, category text, category_id uuid, checked_in_at timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.has_event_role(p_event, array['gate']) then
    raise exception 'You are not on the gate team for this event.' using errcode = '42501';
  end if;
  return query
  select t.token_hash, coalesce(p.name, cr.name), c.name, c.id, t.checked_in_at
  from public.tickets t
  join public.entries e on e.id = t.entry_id
  join public.categories c on c.id = e.category_id
  left join public.profiles p on p.id = e.user_id
  left join public.crews cr on cr.id = e.crew_id
  where c.event_id = p_event and e.status = 'approved';
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Who may call what. New functions are open to everyone by default, so close them all, then open
-- each one to the people who need it. Row-level checks inside each function still apply.
-- ---------------------------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.claim_invites(),
  public.join_event_as_judge(text),
  public.set_event_code(uuid),
  public.become_artist(),
  public.admin_decide_organizer(uuid, text, text),
  public.admin_set_hidden(text, uuid, boolean, text),
  public.admin_set_artist_verified(uuid, boolean),
  public.platform_counts(),
  public.invite_crew_member(uuid, text),
  public.accept_crew_invite(uuid),
  public.payment_details(uuid),
  public.register_entry(uuid, uuid, uuid[]),
  public.cancel_entry(uuid),
  public.submit_payment(uuid, text, text),
  public.approve_payment(uuid, uuid, text),
  public.reject_payment(uuid, text),
  public.undo_payment_decision(uuid),
  public.issue_free_ticket(uuid, uuid, text),
  public.check_in(uuid, text),
  public.sync_check_ins(uuid, jsonb),
  public.undo_check_in(uuid, text),
  public.gate_list(uuid)
  to authenticated;

-- The contact form works without logging in.
grant execute on function
  public.submit_lead(text, text, text, text, text, date, text, text)
  to anon, authenticated;

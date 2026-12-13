-- REG-1, PAY-1, PAY-2, TIX-1, TIX-2: an artist can enter several categories of one event in one go.
-- They pay once for all of them and get one ticket for the event.
--
-- How: the first entry is the "lead". The other entries point to it with lead_entry_id. The payment
-- and the ticket belong to the lead; its amount is the sum of the categories. Approving, rejecting,
-- undoing and cancelling act on the lead and all entries that follow it. Everything else (seats,
-- brackets, results) still works per entry, so nothing there changes.

alter table public.entries
  add column lead_entry_id uuid references public.entries (id) on delete cascade;

create index entries_lead_entry_id_idx on public.entries (lead_entry_id) where lead_entry_id is not null;

-- ---------------------------------------------------------------------------------------------
-- Helpers (not callable from outside)
-- ---------------------------------------------------------------------------------------------

-- "Breaking 1v1 + Popping Solo": the categories one ticket covers, in the order they were entered.
create function private.bundle_categories(p_lead uuid) returns text
language sql stable security definer set search_path = public
as $$
  select string_agg(c.name, ' + ' order by e.created_at, e.entry_no)
  from public.entries e join public.categories c on c.id = e.category_id
  where (e.id = p_lead or e.lead_entry_id = p_lead) and e.status <> 'cancelled';
$$;

-- What one payment must cover: every category of the lead and the entries that follow it.
create function private.bundle_total(p_lead uuid) returns integer
language sql stable security definer set search_path = public
as $$
  select coalesce(sum(c.price_paise), 0)::integer
  from public.entries e join public.categories c on c.id = e.category_id
  where (e.id = p_lead or e.lead_entry_id = p_lead) and e.status <> 'cancelled';
$$;

revoke all on function private.bundle_categories(uuid), private.bundle_total(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Register in several categories (REG-1)
-- ---------------------------------------------------------------------------------------------

-- One call for solo categories of one event. Each one goes through register_entry, so seats, closing
-- dates, the artist-profile check and "already registered" all apply to every category, and if one
-- fails nothing is saved. Returns the lead entry, which is where the person pays.
create function public.register_entries(p_categories uuid[]) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  cats uuid[];
  n integer;
  one uuid;
  made uuid;
  ids uuid[] := '{}';
begin
  if uid is null then
    raise exception 'Log in to register.' using errcode = '42501';
  end if;

  cats := array(
    select x from unnest(p_categories) with ordinality as t(x, o) group by x order by min(o)
  );
  n := coalesce(array_length(cats, 1), 0);
  if n = 0 then
    raise exception 'Pick at least one category.';
  end if;
  if n > 8 then
    raise exception 'Pick up to 8 categories at a time.';
  end if;
  if (select count(*) from public.categories where id = any (cats)) <> n
     or (select count(distinct event_id) from public.categories where id = any (cats)) <> 1 then
    raise exception 'Pick categories from one event.';
  end if;
  if n > 1 and exists (
    select 1 from public.categories where id = any (cats) and (entry_size <> 1 or format = 'audience')
  ) then
    raise exception 'Register crew categories and audience tickets one at a time.';
  end if;

  foreach one in array cats loop
    made := public.register_entry(one);
    ids := ids || made;
  end loop;

  if n > 1 then
    update public.entries set lead_entry_id = ids[1] where id = any (ids[2:n]);
  end if;
  return ids[1];
end;
$$;

revoke execute on function public.register_entries(uuid[]) from public, anon;
grant execute on function public.register_entries(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Cancel (a lead cancels the whole registration)
-- ---------------------------------------------------------------------------------------------

create or replace function public.cancel_entry(p_entry uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ent public.entries;
  lead_status text;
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

  if ent.lead_entry_id is not null then
    -- One category can be dropped only before the payment is sent; after that the amount is fixed.
    select status into lead_status from public.entries where id = ent.lead_entry_id;
    if lead_status <> 'pending_payment' then
      raise exception 'Cancel the whole registration instead. The payment covers all its categories.';
    end if;
    update public.entries set status = 'cancelled' where id = p_entry;
  else
    update public.entries set status = 'cancelled'
    where (id = p_entry or lead_entry_id = p_entry) and status <> 'cancelled';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Payment (PAY-1, PAY-2): one payment for the lead and everything that follows it
-- ---------------------------------------------------------------------------------------------

create or replace function public.submit_payment(p_entry uuid, p_utr text, p_proof_path text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ent public.entries;
  cat public.categories;
  ev_status text;
  total integer;
  new_id uuid;
begin
  select * into ent from public.entries where id = p_entry;
  -- A person who sends the payment from one of the later entries pays through the lead.
  if found and ent.lead_entry_id is not null then
    p_entry := ent.lead_entry_id;
  end if;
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
  total := private.bundle_total(p_entry);
  if total = 0 then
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
  values (p_entry, total, p_utr, p_proof_path)
  returning id into new_id;
  update public.entries set status = 'pending_review'
  where (id = p_entry or lead_entry_id = p_entry) and status = 'pending_payment';
  return new_id;
end;
$$;

create or replace function public.approve_payment(p_payment uuid, p_ticket uuid, p_token_hash text) returns uuid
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
  update public.entries set status = 'approved'
  where (id = pay.entry_id or lead_entry_id = pay.entry_id) and status <> 'cancelled';
  insert into public.tickets (id, entry_id, token_hash) values (p_ticket, pay.entry_id, p_token_hash)
  on conflict (entry_id) do nothing;
  select id into ticket_id from public.tickets where entry_id = pay.entry_id;
  return ticket_id;
end;
$$;

create or replace function public.reject_payment(p_payment uuid, p_reason text) returns void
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
  update public.entries set status = 'pending_payment'
  where (id = pay.entry_id or lead_entry_id = pay.entry_id) and status <> 'cancelled';
end;
$$;

create or replace function public.undo_payment_decision(p_payment uuid) returns void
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
  update public.entries set status = 'pending_review'
  where (id = pay.entry_id or lead_entry_id = pay.entry_id) and status <> 'cancelled';
end;
$$;

create or replace function public.issue_free_ticket(p_entry uuid, p_ticket uuid, p_token_hash text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  ent public.entries;
  ticket_id uuid;
begin
  select * into ent from public.entries where id = p_entry;
  if found and ent.lead_entry_id is not null then
    p_entry := ent.lead_entry_id;
  end if;
  select * into ent from public.entries where id = p_entry for update;
  if not found or not (
    ent.user_id = uid or (ent.crew_id is not null and private.is_crew_captain(ent.crew_id))
  ) then
    raise exception 'We could not find your entry.' using errcode = 'P0002';
  end if;
  if private.bundle_total(p_entry) <> 0 then
    raise exception 'This category needs a payment.';
  end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'The ticket code is not valid. Try again.';
  end if;
  if ent.status = 'pending_payment' then
    update public.entries set status = 'approved'
    where (id = p_entry or lead_entry_id = p_entry) and status = 'pending_payment';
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
-- Gate (TIX-2, TIX-3): the ticket names every category it covers
-- ---------------------------------------------------------------------------------------------

create or replace function public.check_in(p_event uuid, p_token_hash text) returns jsonb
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

  select t.id, t.checked_in_at, e.status, c.event_id, private.bundle_categories(e.id) as category,
         coalesce(p.name, cr.name) as who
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

create or replace function public.gate_list(p_event uuid)
returns table (
  token_hash text,
  name text,
  category text,
  category_id uuid,
  checked_in_at timestamptz,
  entry_no integer
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.has_event_role(p_event, array['gate']) then
    raise exception 'You are not on the gate team for this event.' using errcode = '42501';
  end if;
  return query
  select t.token_hash, coalesce(p.name, cr.name), private.bundle_categories(e.id), c.id, t.checked_in_at, e.entry_no
  from public.tickets t
  join public.entries e on e.id = t.entry_id
  join public.categories c on c.id = e.category_id
  left join public.profiles p on p.id = e.user_id
  left join public.crews cr on cr.id = e.crew_id
  where c.event_id = p_event and e.status = 'approved'
  order by e.entry_no;
end;
$$;

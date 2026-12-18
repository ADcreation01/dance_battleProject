-- The ticket email (PAY-2, TIX-1, TIX-4 follow-up from the QA run, finding F-10).
--
-- The page promises "your QR ticket here and by email", but nothing sent an email. The database keeps
-- a queue: every new ticket adds one row that becomes due 45 seconds later. The approver has a 30 second
-- undo; undoing deletes the ticket, and the queued row goes with it (on delete cascade), so a ticket that
-- was taken back is never mailed. The app's mail route (server only, service role) asks for the due rows,
-- sends them and reports back. Nobody else can read or call any of it.
--
-- Only tickets created after this migration are mailed; older tickets are not queued.

create table public.ticket_emails (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null unique references public.tickets (id) on delete cascade,
  send_after timestamptz not null default now() + interval '45 seconds',
  -- Set when a sender picked the row up; another sender skips it for 5 minutes.
  claimed_at timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz,
  last_error text check (char_length(last_error) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ticket_emails enable row level security;
-- No policy on purpose: no signed-in person and no visitor can read or write this table. Only the
-- functions below, which only the server's service role may call.
revoke all on public.ticket_emails from anon, authenticated;

create trigger set_updated_at before update on public.ticket_emails
  for each row execute function public.set_updated_at();

create index ticket_emails_due on public.ticket_emails (send_after) where sent_at is null;

create function private.queue_ticket_email() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.ticket_emails (ticket_id) values (new.id) on conflict (ticket_id) do nothing;
  return new;
end;
$$;

create trigger tickets_queue_email after insert on public.tickets
  for each row execute function private.queue_ticket_email();

-- The mails that are due, with everything the message needs. Each row is leased for 5 minutes and its
-- attempt counted, so two senders running at once never send the same mail and a crashed sender is
-- retried. After 5 attempts a row is left alone (last_error says why). Crew entries go to the captain.
create function public.claim_ticket_emails(p_limit integer default 20) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  result jsonb;
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    p_limit := 20;
  end if;

  with due as (
    select q.id
    from public.ticket_emails q
    join public.tickets t on t.id = q.ticket_id
    join public.entries e on e.id = t.entry_id
    left join public.crews c on c.id = e.crew_id
    join auth.users u on u.id = coalesce(e.user_id, c.captain_id)
    where q.sent_at is null
      and q.attempts < 5
      and q.send_after <= now()
      and (q.claimed_at is null or q.claimed_at < now() - interval '5 minutes')
      and u.email is not null
    order by q.send_after
    limit p_limit
    for update of q skip locked
  ), marked as (
    update public.ticket_emails q
    set attempts = q.attempts + 1, claimed_at = now()
    from due
    where q.id = due.id
    returning q.id, q.ticket_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id,
      'ticket_id', m.ticket_id,
      'to_email', u.email,
      'name', coalesce(p.name, c.name, 'there'),
      'event_title', ev.title,
      'venue', ev.venue,
      'city', ev.city,
      'starts_at', ev.starts_at,
      'category', cat.name,
      'entry_no', e.entry_no
    ) order by m.id), '[]'::jsonb)
  into result
  from marked m
  join public.tickets t on t.id = m.ticket_id
  join public.entries e on e.id = t.entry_id
  join public.categories cat on cat.id = e.category_id
  join public.events ev on ev.id = cat.event_id
  left join public.crews c on c.id = e.crew_id
  join auth.users u on u.id = coalesce(e.user_id, c.captain_id)
  left join public.profiles p on p.id = u.id;

  return result;
end;
$$;

-- The sender reports the result: no error means it went out. A failure is tried again later, a little
-- longer after each attempt.
create function public.finish_ticket_email(p_id uuid, p_error text default null) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_error is null then
    update public.ticket_emails set sent_at = now(), claimed_at = null, last_error = null where id = p_id;
  else
    update public.ticket_emails
    set claimed_at = null,
        last_error = left(p_error, 300),
        send_after = now() + attempts * interval '2 minutes'
    where id = p_id;
  end if;
end;
$$;

revoke execute on function public.claim_ticket_emails(integer), public.finish_ticket_email(uuid, text)
  from public, anon, authenticated;
grant execute on function public.claim_ticket_emails(integer), public.finish_ticket_email(uuid, text)
  to service_role;
revoke execute on function private.queue_ticket_email() from public, anon, authenticated;

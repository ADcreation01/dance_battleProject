-- EVT-1, EVT-3, REG-1: a ticket window and an event window, each with a date AND a time.
-- Changed by the product owner on 2026-12-17 after a client test: ticket sales must be able to open
-- and close at exact times, and keep going after the event has started (for example the event starts
-- at 10:30 and tickets close at 2:00 pm).
--
--  * events.starts_at and events.ends_at are the event window.
--  * events.tickets_open_at and events.tickets_close_at are the ticket window for the whole event.
--  * categories.closes_at stays. The app sets it to the ticket close time, and a category may close
--    earlier than the window but never later (the earlier of the two wins in register_entry).
--  * The window is optional while an event is a draft, and required to publish.
--  * Existing events keep working: they get a window made from what they already had.
-- Backward compatible: a site that does not know the new columns keeps working, because a window
-- left empty means "no extra limit".

alter table public.events
  add column tickets_open_at timestamptz,
  add column tickets_close_at timestamptz;

-- Events saved before this change had no end time (the wizard never asked for one). Give them six
-- hours, so they stop looking finished the minute they start.
update public.events set ends_at = starts_at + interval '6 hours'
where ends_at is null and starts_at is not null;

-- The old close date was per category. The window closes when the last category closed, but never
-- after the event ends. It opened when the event was created.
update public.events e
set tickets_close_at = least(
  coalesce((select max(c.closes_at) from public.categories c where c.event_id = e.id), e.ends_at),
  e.ends_at
)
where e.ends_at is not null;

update public.events
set tickets_open_at = least(created_at, tickets_close_at - interval '1 minute')
where tickets_close_at is not null;

alter table public.events
  add constraint events_ticket_window_order
    check (tickets_open_at is null or tickets_close_at is null or tickets_open_at < tickets_close_at),
  add constraint events_ticket_window_in_event
    check (tickets_close_at is null or ends_at is null or tickets_close_at <= ends_at);

-- The organizer team sets the window like the other event columns (ends_at already has a grant).
grant insert (tickets_open_at, tickets_close_at) on public.events to authenticated;
grant update (tickets_open_at, tickets_close_at) on public.events to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Publishing needs the whole schedule
-- ---------------------------------------------------------------------------------------------

create or replace function public.guard_event_update() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if not (
      (old.status = 'draft' and new.status in ('published', 'cancelled'))
      or (old.status = 'published' and new.status in ('live', 'cancelled'))
      or (old.status = 'live' and new.status in ('done', 'cancelled'))
    ) then
      raise exception 'This event cannot change from % to %.', old.status, new.status
        using errcode = 'check_violation';
    end if;

    if new.status = 'published' then
      if new.poster_url is null or new.starts_at is null or coalesce(new.venue, '') = '' then
        raise exception 'Add a poster, date and venue before publishing.' using errcode = 'check_violation';
      end if;
      if new.ends_at is null or new.tickets_open_at is null or new.tickets_close_at is null then
        raise exception 'Set when the event starts and ends, and when tickets open and close, before publishing.'
          using errcode = 'check_violation';
      end if;
      if new.ends_at <= new.starts_at then
        raise exception 'The event must end after it starts.' using errcode = 'check_violation';
      end if;
      if new.venue_lat is null or new.venue_lng is null then
        raise exception 'Pick the venue on the map before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (select 1 from public.categories where event_id = new.id) then
        raise exception 'Add at least one category before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (
        select 1 from public.organizers
        where id = new.organizer_id and status = 'approved' and (upi_id is not null or bank is not null)
      ) then
        raise exception 'Your organizer account needs approval and a payment method (UPI ID or bank account) before you can publish.'
          using errcode = 'check_violation';
      end if;
    end if;

    if new.status = 'cancelled' and coalesce(btrim(new.cancel_reason), '') = '' then
      raise exception 'Say why the event is cancelled.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Registering respects the window (everything else in register_entry is as before)
-- ---------------------------------------------------------------------------------------------

create or replace function public.register_entry(p_category uuid, p_crew uuid default null, p_roster uuid[] default '{}')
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
  -- REG-1: anyone who dances in a category needs a filled artist profile first. Audience tickets
  -- are for people who only watch, so they are not checked.
  if cat.format <> 'audience' and not private.artist_profile_ready(uid) then
    raise exception 'Complete your artist profile before you register.' using errcode = 'P0001';
  end if;
  select * into ev from public.events where id = cat.event_id;
  if ev.status not in ('published', 'live') or ev.hidden then
    raise exception 'Registration is not open for this event.';
  end if;
  -- The ticket window. An event with no window set has no extra limit.
  if ev.tickets_open_at is not null and now() < ev.tickets_open_at then
    raise exception 'Ticket sales open on %.',
      to_char(ev.tickets_open_at at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI AM');
  end if;
  if ev.tickets_close_at is not null and now() >= ev.tickets_close_at then
    raise exception 'Ticket sales for this event have closed.';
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

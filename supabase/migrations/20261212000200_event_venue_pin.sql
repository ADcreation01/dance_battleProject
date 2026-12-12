-- EVT-1: the venue is a pin on a map. An organizer picks it from a venue search (OpenStreetMap), and an
-- event cannot be published without it. Public: it is only where the event is.

alter table public.events
  add column venue_lat double precision check (venue_lat between -90 and 90),
  add column venue_lng double precision check (venue_lng between -180 and 180),
  add constraint events_venue_pin_both check ((venue_lat is null) = (venue_lng is null));

grant insert (venue_lat, venue_lng) on public.events to authenticated;
grant update (venue_lat, venue_lng) on public.events to authenticated;

-- Same checks as before, and a published event now needs its venue pin.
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
      if new.venue_lat is null or new.venue_lng is null then
        raise exception 'Pick the venue on the map before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (select 1 from public.categories where event_id = new.id) then
        raise exception 'Add at least one category before publishing.' using errcode = 'check_violation';
      end if;
      if not exists (
        select 1 from public.organizers where id = new.organizer_id and status = 'approved' and upi_id is not null
      ) then
        raise exception 'Your organizer account needs approval and a UPI ID before you can publish.'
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

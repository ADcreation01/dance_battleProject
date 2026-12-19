-- REG-1: the public seat count is right for audience tickets and after a no-show.
--
-- The event page counted seats from public_entries (approved dancers only, audience left out so no
-- buyer's name is ever public). So audience tickets showed "50 of 50 left" forever, and a no-show gave
-- its seat back on a live event. The capacity check in register_entry counts every entry that is not
-- cancelled, rejected or a no-show (a pending payment holds its seat), so the page must count the same way.
--
-- This function returns only a number per category: no names, no entry ids. It covers categories of events
-- that are public (not a draft, not hidden), the same events public_entries covers.

create function public.category_seats_taken() returns table (category_id uuid, taken integer)
language sql stable security definer set search_path = public
as $$
  select c.id, count(e.id)::int
  from public.categories c
  join public.events ev on ev.id = c.event_id and ev.status <> 'draft' and not ev.hidden
  left join public.entries e on e.category_id = c.id and e.status not in ('cancelled', 'rejected', 'no_show')
  group by c.id;
$$;

revoke all on function public.category_seats_taken() from public;
grant execute on function public.category_seats_taken() to anon, authenticated;

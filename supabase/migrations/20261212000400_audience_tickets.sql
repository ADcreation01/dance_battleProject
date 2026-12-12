-- EVT-1: audience tickets. An event can sell tickets to people who only watch. It is one more row in
-- `categories` with the format 'audience', so registering, paying by UPI or bank, approval, the QR
-- ticket and the gate all work the same as for a dancer category.
--
--  * One audience category per event, for one person per ticket (entry_size 1).
--  * Its price and seat count are the ticket price and the number of audience places.
--  * Audience names never appear in public_entries (brackets and results are for dancers).

alter table public.categories drop constraint categories_format_check;
alter table public.categories
  add constraint categories_format_check check (
    format in ('1v1', '2v2', '3v3', 'crew', 'seven_to_smoke', 'timed_battle', 'audition', 'solo_stage', 'group_choreo', 'workshop', 'audience')
  ),
  add constraint categories_audience_single check (format <> 'audience' or entry_size = 1);

create unique index categories_one_audience_per_event on public.categories (event_id)
  where format = 'audience';

create or replace view public.public_entries with (security_barrier = true) as
  select
    e.id,
    e.category_id,
    e.status,
    coalesce(p.name, cr.name) as name,
    p.handle,
    cr.slug as crew_slug
  from public.entries e
  join public.categories c on c.id = e.category_id and c.format <> 'audience'
  left join public.profiles p on p.id = e.user_id and not p.hidden
  left join public.crews cr on cr.id = e.crew_id
  where e.status in ('approved', 'no_show')
    and exists (
      select 1 from public.events ev
      where ev.id = c.event_id and ev.status <> 'draft' and not ev.hidden
    );

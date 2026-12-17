-- EVT-1, EVT-3, REG-1: the ticket window (opens and closes at an exact date and time) is separate from
-- the event window, and the organizer starts and ends the event.
-- Cast: organizer (91), dancers 92 and 93 with filled artist profiles, a visitor with no login.
begin;
delete from public.events;
delete from public.organizers;
select plan(21);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'tw-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[91, 92, 93]) as n;
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000091', 'aaaaaaaa-0000-4000-8000-000000000091', 'Window Org', 'Pune', '9845012391', '@tw', 'tw@okaxis', 'approved');

insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-0000-4000-8000-000000000092', 'artist'), ('aaaaaaaa-0000-4000-8000-000000000093', 'artist');
update public.profiles set handle = 'tw92', city = 'Pune', bio = 'Hi', styles = '{popping}' where id = 'aaaaaaaa-0000-4000-8000-000000000092';
update public.profiles set handle = 'tw93', city = 'Pune', bio = 'Hi', styles = '{locking}' where id = 'aaaaaaaa-0000-4000-8000-000000000093';

-- A: tickets open in an hour. B: tickets open, and the event started 30 minutes ago.
-- C: tickets closed an hour ago. D: an older event with no window. E: the category closed earlier.
-- F: a draft with no schedule yet.
insert into public.events (id, organizer_id, title, slug, poster_url, venue, venue_lat, venue_lng, city, starts_at, ends_at, tickets_open_at, tickets_close_at, status) values
  ('cccccccc-0000-4000-8000-00000000009a', 'bbbbbbbb-0000-4000-8000-000000000091', 'Event A', 'tw-a', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() + interval '5 hours', now() + interval '9 hours', now() + interval '1 hour', now() + interval '3 hours', 'published'),
  ('cccccccc-0000-4000-8000-00000000009b', 'bbbbbbbb-0000-4000-8000-000000000091', 'Event B', 'tw-b', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() - interval '30 minutes', now() + interval '4 hours', now() - interval '2 hours', now() + interval '1 hour', 'published'),
  ('cccccccc-0000-4000-8000-00000000009c', 'bbbbbbbb-0000-4000-8000-000000000091', 'Event C', 'tw-c', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() - interval '3 hours', now() + interval '3 hours', now() - interval '4 hours', now() - interval '1 hour', 'published'),
  ('cccccccc-0000-4000-8000-00000000009d', 'bbbbbbbb-0000-4000-8000-000000000091', 'Event D', 'tw-d', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() + interval '1 day', now() + interval '1 day 6 hours', null, null, 'published'),
  ('cccccccc-0000-4000-8000-00000000009e', 'bbbbbbbb-0000-4000-8000-000000000091', 'Event E', 'tw-e', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() - interval '30 minutes', now() + interval '4 hours', now() - interval '2 hours', now() + interval '1 hour', 'published'),
  ('cccccccc-0000-4000-8000-00000000009f', 'bbbbbbbb-0000-4000-8000-000000000091', 'Event F', 'tw-f', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() + interval '10 days', null, null, null, 'draft');
insert into public.categories (id, event_id, name, format, entry_size, capacity, closes_at) values
  ('dddddddd-0000-4000-8000-00000000009a', 'cccccccc-0000-4000-8000-00000000009a', '1v1', '1v1', 1, 20, now() + interval '3 hours'),
  ('dddddddd-0000-4000-8000-00000000009b', 'cccccccc-0000-4000-8000-00000000009b', '1v1', '1v1', 1, 20, now() + interval '1 hour'),
  ('dddddddd-0000-4000-8000-00000000009c', 'cccccccc-0000-4000-8000-00000000009c', 'Audience', 'audience', 1, 20, now() + interval '3 hours'),
  ('dddddddd-0000-4000-8000-00000000009d', 'cccccccc-0000-4000-8000-00000000009d', '1v1', '1v1', 1, 20, now() + interval '1 day'),
  ('dddddddd-0000-4000-8000-00000000009e', 'cccccccc-0000-4000-8000-00000000009e', '1v1', '1v1', 1, 20, now() - interval '1 hour'),
  ('dddddddd-0000-4000-8000-00000000009f', 'cccccccc-0000-4000-8000-00000000009f', '1v1', '1v1', 1, 20, now() + interval '9 days');

-- Dancers: the ticket window decides, not the event's start time.
select pg_temp.as_user(92);
select throws_like($$select public.register_entry('dddddddd-0000-4000-8000-00000000009a')$$, 'Ticket sales open on %',
  'EVT-3 before the window opens, registering says when sales open');
select lives_ok($$select public.register_entry('dddddddd-0000-4000-8000-00000000009b')$$,
  'EVT-3 inside the window, registering works even though the event has already started');
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-00000000009c')$$, 'P0001',
  'Ticket sales for this event have closed.', 'EVT-3 after the window closes, registering is refused');
select lives_ok($$select public.register_entry('dddddddd-0000-4000-8000-00000000009d')$$,
  'EVT-3 an event with no window set keeps working as before');
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-00000000009e')$$, 'P0001',
  'Registration for this category has closed.', 'EVT-3 a category can close earlier than the window');

select pg_temp.as_anon();
select is((select count(*)::int from public.events where id = 'cccccccc-0000-4000-8000-00000000009b' and tickets_close_at is not null),
  1, 'EVT-3 a visitor can read the window, so public pages can show it');
select throws_ok($$update public.events set tickets_close_at = now() + interval '2 hours' where id = 'cccccccc-0000-4000-8000-00000000009b'$$,
  '42501', null, 'EVT-3 a visitor cannot change the window');

-- The organizer team sets the window.
select pg_temp.as_user(91);
select lives_ok($$update public.events set tickets_close_at = now() + interval '2 hours' where id = 'cccccccc-0000-4000-8000-00000000009b'$$,
  'EVT-3 the organizer extends the ticket window');
select throws_ok($$update public.events set tickets_close_at = tickets_open_at - interval '1 minute' where id = 'cccccccc-0000-4000-8000-00000000009b'$$,
  '23514', null, 'EVT-3 tickets cannot close before they open');
select throws_ok($$update public.events set tickets_close_at = ends_at + interval '1 minute' where id = 'cccccccc-0000-4000-8000-00000000009b'$$,
  '23514', null, 'EVT-3 tickets cannot be sold after the event ends');

-- Another logged-in person cannot move the window or start the event.
select pg_temp.as_user(93);
update public.events set tickets_close_at = now() + interval '30 days', status = 'live' where id = 'cccccccc-0000-4000-8000-00000000009a';
reset role;
select is((select status || ' ' || (tickets_close_at < now() + interval '4 hours')::text from public.events where id = 'cccccccc-0000-4000-8000-00000000009a'),
  'published true', 'EVT-3 another user cannot change the window or start the event');

-- Publishing needs the whole schedule.
select pg_temp.as_user(91);
select throws_ok($$update public.events set status = 'published' where id = 'cccccccc-0000-4000-8000-00000000009f'$$, '23514',
  'Set when the event starts and ends, and when tickets open and close, before publishing.',
  'EVT-1 an event with no schedule cannot be published');
select lives_ok($$update public.events set ends_at = starts_at, tickets_open_at = now(), tickets_close_at = starts_at - interval '1 hour' where id = 'cccccccc-0000-4000-8000-00000000009f'$$,
  'EVT-1 the organizer saves a schedule');
select throws_ok($$update public.events set status = 'published' where id = 'cccccccc-0000-4000-8000-00000000009f'$$, '23514',
  'The event must end after it starts.', 'EVT-1 an event that ends when it starts cannot be published');
select lives_ok($$update public.events set ends_at = starts_at + interval '6 hours' where id = 'cccccccc-0000-4000-8000-00000000009f'$$,
  'EVT-1 the organizer fixes the end time');
select lives_ok($$update public.events set status = 'published' where id = 'cccccccc-0000-4000-8000-00000000009f'$$,
  'EVT-1 a complete schedule publishes');

-- Starting and ending the event.
select lives_ok($$update public.events set status = 'live' where id = 'cccccccc-0000-4000-8000-00000000009b'$$,
  'EVT-3 the organizer starts the event');
select pg_temp.as_user(93);
select lives_ok($$select public.register_entry('dddddddd-0000-4000-8000-00000000009b')$$,
  'EVT-3 while the event runs and the window is open, tickets still sell');
select pg_temp.as_user(91);
select lives_ok($$update public.events set status = 'done' where id = 'cccccccc-0000-4000-8000-00000000009b'$$,
  'EVT-3 the organizer ends the event');
select pg_temp.as_user(92);
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-00000000009b')$$, 'P0001',
  'Registration is not open for this event.', 'EVT-3 once the event has ended, registering is refused');
select pg_temp.as_user(91);
select throws_ok($$update public.events set status = 'live' where id = 'cccccccc-0000-4000-8000-00000000009b'$$, '23514',
  'This event cannot change from done to live.', 'EVT-3 an ended event cannot be started again');

reset role;
select * from finish();
rollback;

-- EVT-1: an event needs its venue pin to be published. Cast: organizer (71), another organizer (72), a visitor.
begin;
select plan(10);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'pin-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[71, 72]) as n;
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status) values
  ('bbbbbbbb-0000-4000-8000-000000000071', 'aaaaaaaa-0000-4000-8000-000000000071', 'Pin Org', 'Pune', '9845012371', '@pin', 'pin@okaxis', 'approved'),
  ('bbbbbbbb-0000-4000-8000-000000000072', 'aaaaaaaa-0000-4000-8000-000000000072', 'Other Org', 'Pune', '9845012372', '@other', 'other@okaxis', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, tickets_open_at, tickets_close_at, status) values
  ('cccccccc-0000-4000-8000-000000000071', 'bbbbbbbb-0000-4000-8000-000000000071', 'Pin Jam', 'pin-jam', 'p.jpg', 'Hall', 'Pune', now() + interval '30 days', now() + interval '30 days 6 hours', now(), now() + interval '30 days 2 hours', 'draft');
insert into public.categories (event_id, name, format, capacity, closes_at)
values ('cccccccc-0000-4000-8000-000000000071', '1v1', '1v1', 8, now() + interval '20 days');

select pg_temp.as_user(71);
select throws_ok(
  $$update public.events set status = 'published' where id = 'cccccccc-0000-4000-8000-000000000071'$$,
  '23514', 'Pick the venue on the map before publishing.', 'EVT-1 an event with no venue pin cannot be published');
select throws_ok(
  $$update public.events set venue_lat = 18.52 where id = 'cccccccc-0000-4000-8000-000000000071'$$,
  '23514', null, 'EVT-1 a pin needs both latitude and longitude');
select throws_ok(
  $$update public.events set venue_lat = 91, venue_lng = 73.85 where id = 'cccccccc-0000-4000-8000-000000000071'$$,
  '23514', null, 'EVT-1 a pin outside the world is refused');
select lives_ok(
  $$update public.events set venue_lat = 18.5204, venue_lng = 73.8567 where id = 'cccccccc-0000-4000-8000-000000000071'$$,
  'EVT-1 the organizer sets the venue pin on their draft');
select lives_ok(
  $$update public.events set status = 'published' where id = 'cccccccc-0000-4000-8000-000000000071'$$,
  'EVT-1 with the pin set, the event publishes');

select pg_temp.as_user(72);
select lives_ok(
  $$update public.events set venue_lat = 1, venue_lng = 1 where id = 'cccccccc-0000-4000-8000-000000000071'$$,
  'EVT-1 another organizer''s update is ignored without an error');
select pg_temp.as_user(71);
select is(
  (select venue_lat from public.events where id = 'cccccccc-0000-4000-8000-000000000071'),
  18.5204::double precision, 'EVT-1 another organizer cannot move the pin');

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is(
  (select venue_lat::text || ',' || venue_lng::text from public.events where id = 'cccccccc-0000-4000-8000-000000000071'),
  '18.5204,73.8567', 'EVT-1 a visitor can read the pin of a published event');
select throws_ok(
  $$update public.events set venue_lat = 2, venue_lng = 2 where id = 'cccccccc-0000-4000-8000-000000000071'$$,
  '42501', null, 'EVT-1 a visitor cannot move the pin');
select is((select count(*)::int from public.events where venue_lat is not null and status = 'draft'), 0, 'EVT-1 a draft pin is not public');

select * from finish();
rollback;

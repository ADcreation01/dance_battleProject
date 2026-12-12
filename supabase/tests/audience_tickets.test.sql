-- EVT-1: audience tickets are a category with the format 'audience'. Cast: organizer (91), dancer (92), a visitor.
begin;
select plan(8);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'aud-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[91, 92]) as n;
insert into public.profiles (id, name) values ('aaaaaaaa-0000-4000-8000-000000000092', 'Watcher')
on conflict (id) do update set name = 'Watcher';
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000091', 'aaaaaaaa-0000-4000-8000-000000000091', 'Aud Org', 'Pune', '9845012391', '@aud', 'aud@okaxis', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, venue_lat, venue_lng, city, starts_at, status) values
  ('cccccccc-0000-4000-8000-000000000091', 'bbbbbbbb-0000-4000-8000-000000000091', 'Aud Jam', 'aud-jam', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() + interval '30 days', 'published');

select pg_temp.as_user(91);
select lives_ok(
  $$insert into public.categories (event_id, name, format, entry_size, price_paise, capacity, closes_at)
    values ('cccccccc-0000-4000-8000-000000000091', 'Audience ticket', 'audience', 1, 20000, 100, now() + interval '29 days')$$,
  'EVT-1 the organizer adds audience tickets with a price and a number of places');
select throws_ok(
  $$insert into public.categories (event_id, name, format, entry_size, price_paise, capacity, closes_at)
    values ('cccccccc-0000-4000-8000-000000000091', 'More audience', 'audience', 1, 10000, 50, now() + interval '29 days')$$,
  '23505', null, 'EVT-1 an event has one audience ticket type');
select lives_ok(
  $$update public.categories set price_paise = 25000, capacity = 120 where event_id = 'cccccccc-0000-4000-8000-000000000091'$$,
  'EVT-1 the organizer changes the audience price and places');

reset role;
select throws_ok(
  $$insert into public.categories (event_id, name, format, entry_size, price_paise, capacity, closes_at)
    values ('cccccccc-0000-4000-8000-000000000091', 'Audience pair', 'audience', 2, 10000, 50, now() + interval '29 days')$$,
  '23514', null, 'EVT-1 an audience ticket is for one person');
delete from public.categories where event_id = 'cccccccc-0000-4000-8000-000000000091';
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at)
values ('dddddddd-0000-4000-8000-000000000091', 'cccccccc-0000-4000-8000-000000000091', 'Audience ticket', 'audience', 1, 20000, 1, now() + interval '29 days');

select pg_temp.as_user(92);
select lives_ok(
  $$select public.register_entry('dddddddd-0000-4000-8000-000000000091')$$,
  'REG-1 a dancer or visitor with an account buys an audience ticket the same way as an entry');
select pg_temp.as_user(91);
select throws_ok(
  $$select public.register_entry('dddddddd-0000-4000-8000-000000000091')$$,
  'P0001', 'This category is full.', 'REG-1 the audience places run out like any category');

reset role;
update public.entries set status = 'approved' where category_id = 'dddddddd-0000-4000-8000-000000000091';
select is(
  (select count(*)::int from public.public_entries where category_id = 'dddddddd-0000-4000-8000-000000000091'),
  0, 'PUB-3 an approved audience ticket never shows a name in public entries');
set local role anon;
select is(
  (select count(*)::int from public.categories where id = 'dddddddd-0000-4000-8000-000000000091'),
  1, 'EVT-1 a visitor sees the audience price and places of a published event');

select * from finish();
rollback;

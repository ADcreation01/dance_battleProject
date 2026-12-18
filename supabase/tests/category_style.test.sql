-- EVT-1, EVT-2: a category can carry a dance style. The organizer team sets it, anyone reads it on a
-- published event, nobody else changes it.
-- Cast: org (user 2) owns the events; user 9 has no part in them.
begin;
delete from public.events;
delete from public.organizers;
select plan(9);

create function pg_temp.u(n integer) returns uuid language sql immutable
as $$ select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(n), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select pg_temp.u(n), 'user' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[2, 9]) as n;
insert into public.user_roles (user_id, role) values (pg_temp.u(2), 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status) values
  ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published'),
  ('cccccccc-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'Spring Jam', 'spring-jam', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '60 days', now() + interval '61 days', 'draft');

-- The organizer sets a style, preset or typed, on a draft event's categories.
select pg_temp.as_user(2);
select lives_ok($$insert into public.categories (event_id, name, format, entry_size, price_paise, capacity, closes_at, judging, style)
  values ('cccccccc-0000-4000-8000-000000000002', 'Breaking 1v1', '1v1', 1, 0, 16, now() + interval '50 days', '{}', 'Breaking')$$,
  'EVT-2: the organizer adds a category with a style');
select lives_ok($$insert into public.categories (event_id, name, format, entry_size, price_paise, capacity, closes_at, judging, style)
  values ('cccccccc-0000-4000-8000-000000000002', 'Waacking showdown', '1v1', 1, 0, 16, now() + interval '50 days', '{}', 'Waacking')$$,
  'EVT-2: a style the organizer typed works too');
select lives_ok($$update public.categories set style = 'Hip-hop' where name = 'Breaking 1v1' and event_id = 'cccccccc-0000-4000-8000-000000000002'$$,
  'EVT-2: the organizer changes the style of a category');
select throws_ok($$update public.categories set style = 'X' where name = 'Breaking 1v1' and event_id = 'cccccccc-0000-4000-8000-000000000002'$$, '23514',
  null, 'EVT-2: a style of one letter is refused');
select throws_ok($$update public.categories set style = repeat('a', 41) where name = 'Breaking 1v1' and event_id = 'cccccccc-0000-4000-8000-000000000002'$$, '23514',
  null, 'EVT-2: a style longer than 40 letters is refused');

-- Another signed-in user cannot change it: the update finds no row they may touch.
select pg_temp.as_user(9);
select lives_ok($$update public.categories set style = 'Popping' where name = 'Breaking 1v1' and event_id = 'cccccccc-0000-4000-8000-000000000002'$$,
  'EVT-2: an outsider update runs but touches nothing');
select pg_temp.as_user(2);
select is((select style from public.categories where name = 'Breaking 1v1' and event_id = 'cccccccc-0000-4000-8000-000000000002'), 'Hip-hop',
  'EVT-2: the style is still what the organizer set');

-- The public reads the style of a published event's category, and sees nothing of a draft.
reset role;
insert into public.categories (event_id, name, format, entry_size, price_paise, capacity, closes_at, judging, style)
values ('cccccccc-0000-4000-8000-000000000001', 'Popping 1v1', '1v1', 1, 0, 16, now() + interval '20 days', '{}', 'Popping');
select pg_temp.as_anon();
select is((select style from public.categories where name = 'Popping 1v1'), 'Popping',
  'EVT-2: visitors read the style on a published event');
select is((select count(*)::integer from public.categories where event_id = 'cccccccc-0000-4000-8000-000000000002'), 0,
  'EVT-2: visitors do not see the categories of a draft');

select * from finish();
rollback;

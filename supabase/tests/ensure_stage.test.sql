-- The organizer sets up the stage of a category from the app (BAT-2, STG-1, AUD-1).
-- Cast: org (user 2) owns the event; judge (11) judges; dancers 21 to 24 have approved 1v1 entries;
-- user 9 has no part in the event.
begin;
delete from public.events;
delete from public.organizers;
select plan(15);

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
from unnest(array[2, 9, 11, 21, 22, 23, 24]) as n;
insert into public.user_roles (user_id, role) values (pg_temp.u(2), 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status) values
  ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published'),
  ('cccccccc-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'Spring Jam', 'spring-jam', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '60 days', now() + interval '61 days', 'draft');
insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(11), 'judge', 'active');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at, judging) values
  ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '1v1 Open', '1v1', 1, 0, 16, now() + interval '20 days', '{}'),
  ('dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', 'Solo Showcase', 'solo_stage', 1, 0, 16, now() + interval '20 days', '{}'),
  ('dddddddd-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000001', 'Audition', 'audition', 1, 0, 16, now() + interval '20 days', '{}'),
  ('dddddddd-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000001', 'Workshop', 'workshop', 1, 0, 16, now() + interval '20 days', '{}'),
  ('dddddddd-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000002', 'Draft 1v1', '1v1', 1, 0, 16, now() + interval '50 days', '{}');
insert into public.entries (id, category_id, user_id, status)
select ('ffffffff-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(n), 'approved'
from unnest(array[21, 22, 23, 24]) as n;

-- Who may set the stage up. (Each call is its own statement: a stage made inside a query that reads
-- the table is not visible to that same query.)
select pg_temp.as_user(2);
select lives_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000001')$$,
  'BAT-2: the organizer sets up a 1v1 category');
reset role;
select is((select kind from public.stages where category_id = 'dddddddd-0000-4000-8000-000000000001'),
  'bracket', 'BAT-2: a 1v1 category gets a bracket stage');
select pg_temp.as_user(2);
select lives_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000001')$$,
  'BAT-2: asking again is fine');
reset role;
select is((select count(*)::integer from public.stages where category_id = 'dddddddd-0000-4000-8000-000000000001'), 1,
  'BAT-2: and does not add a second stage');
select pg_temp.as_user(2);
select lives_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000002')$$,
  'STG-1: the organizer sets up a solo stage category');
select lives_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000003')$$,
  'AUD-1: and an audition category');
reset role;
select is((select kind from public.stages where category_id = 'dddddddd-0000-4000-8000-000000000002'),
  'final', 'STG-1: a solo stage category gets a final stage that judges score');
select is((select kind from public.stages where category_id = 'dddddddd-0000-4000-8000-000000000003'),
  'prelim', 'AUD-1: an audition category gets a prelim stage');
select pg_temp.as_user(2);
select throws_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000004')$$, 'P0001',
  'This kind of category has no stage to set up.', 'a workshop has no stage');
select throws_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000005')$$, 'P0001',
  'The show can be set up once the event is published and until it ends.', 'a draft event cannot be set up yet');

-- Everyone else is refused.
select pg_temp.as_user(11);
select throws_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000001')$$, '42501', null, 'BAT-2: a judge cannot set up the show');
select pg_temp.as_user(21);
select throws_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000001')$$, '42501', null, 'BAT-2: a dancer cannot');
select pg_temp.as_user(9);
select throws_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000001')$$, '42501', null, 'BAT-2: someone outside the event cannot');
select pg_temp.as_anon();
select throws_ok($$select public.ensure_stage('dddddddd-0000-4000-8000-000000000001')$$, '42501', null, 'BAT-2: a visitor cannot call it');

-- The whole path the screen takes: stage, then seed, as the organizer.
select pg_temp.as_user(2);
select public.seed_bracket(public.ensure_stage('dddddddd-0000-4000-8000-000000000001'),
  array['ffffffff-0000-4000-8000-000000000021', 'ffffffff-0000-4000-8000-000000000022',
        'ffffffff-0000-4000-8000-000000000023', 'ffffffff-0000-4000-8000-000000000024']::uuid[]);
reset role;
select is((select count(*)::integer from public.battles b join public.stages s on s.id = b.stage_id
  where s.category_id = 'dddddddd-0000-4000-8000-000000000001'), 3,
  'BAT-2: seeding four entries gives two semi finals and a final');

select * from finish();
rollback;

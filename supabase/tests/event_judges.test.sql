-- EVT-1, EVT-4: the judge line-up on the event page. Cast: organizer (91), another organizer (92), a visitor.
begin;
select plan(11);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'jdg-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[91, 92]) as n;
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status) values
  ('bbbbbbbb-0000-4000-8000-000000000091', 'aaaaaaaa-0000-4000-8000-000000000091', 'Jdg Org', 'Pune', '9845012391', '@jdg', 'jdg@okaxis', 'approved'),
  ('bbbbbbbb-0000-4000-8000-000000000092', 'aaaaaaaa-0000-4000-8000-000000000092', 'Other Org', 'Pune', '9845012392', '@oth', 'oth@okaxis', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, venue_lat, venue_lng, city, starts_at, status) values
  ('cccccccc-0000-4000-8000-000000000091', 'bbbbbbbb-0000-4000-8000-000000000091', 'Jdg Jam', 'jdg-jam', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() + interval '30 days', 'published'),
  ('cccccccc-0000-4000-8000-000000000092', 'bbbbbbbb-0000-4000-8000-000000000091', 'Jdg Draft', 'jdg-draft', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() + interval '30 days', 'draft');

select pg_temp.as_user(91);
select lives_ok(
  $$insert into public.event_judges (event_id, name, role_title, achievement, about, image_url, socials, position)
    values ('cccccccc-0000-4000-8000-000000000091', 'Mira Kapoor', 'Head judge', 'National champion 2024', 'Twenty years of contemporary.', 'https://example.com/mira.jpg', '{"instagram":"mira.k","youtube":"mirakapoor"}', 0)$$,
  'EVT-1 the organizer lists a judge with role, achievement, about, photo and social handles');
select lives_ok(
  $$insert into public.event_judges (event_id, name, role_title) values ('cccccccc-0000-4000-8000-000000000092', 'Draft Judge', 'Judge')$$,
  'EVT-1 a judge can be added to a draft event');
select lives_ok(
  $$update public.event_judges set achievement = 'World finalist' where name = 'Mira Kapoor'$$,
  'EVT-1 the organizer edits a judge');
select throws_ok(
  $$insert into public.event_judges (event_id, name, role_title) values ('cccccccc-0000-4000-8000-000000000091', 'M', 'Judge')$$,
  '23514', null, 'EVT-1 a judge needs a real name');
select throws_ok(
  $$insert into public.event_judges (event_id, name, role_title, socials) values ('cccccccc-0000-4000-8000-000000000091', 'Bad Socials', 'Judge', '["x"]')$$,
  '23514', null, 'EVT-1 social handles are stored as an object');

reset role;
insert into public.event_judges (event_id, name, role_title, position)
select 'cccccccc-0000-4000-8000-000000000091', 'Extra ' || n, 'Judge', n from generate_series(1, 11) as n;
select throws_ok(
  $$insert into public.event_judges (event_id, name, role_title) values ('cccccccc-0000-4000-8000-000000000091', 'One Too Many', 'Judge')$$,
  '23514', 'An event can list at most 12 judges.', 'EVT-1 a line-up holds at most 12 judges');
delete from public.event_judges where name like 'Extra %';

select pg_temp.as_user(92);
select throws_ok(
  $$insert into public.event_judges (event_id, name, role_title) values ('cccccccc-0000-4000-8000-000000000091', 'Intruder', 'Judge')$$,
  '42501', null, 'EVT-1 another organizer cannot add a judge to this event');
select is(
  (select count(*)::int from public.event_judges where event_id = 'cccccccc-0000-4000-8000-000000000092'),
  0, 'EVT-1 another organizer cannot see the judges of a draft event');
select lives_ok(
  $$delete from public.event_judges where name = 'Mira Kapoor'$$,
  'EVT-1 another organizer deleting a judge changes nothing');

reset role;
set local role anon;
select is(
  (select count(*)::int from public.event_judges where event_id = 'cccccccc-0000-4000-8000-000000000091'),
  1, 'EVT-1 a visitor sees the judges of a published event, and still sees the one the other organizer tried to delete');
select throws_ok(
  $$insert into public.event_judges (event_id, name, role_title) values ('cccccccc-0000-4000-8000-000000000091', 'Anon Judge', 'Judge')$$,
  '42501', null, 'EVT-1 a visitor cannot add a judge');

select * from finish();
rollback;

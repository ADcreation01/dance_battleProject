-- LIVE-5: how far the judges are with a solo stage, as counts only.
-- Cast: org (user 2) owns the event; judges 11 and 12; host 13; dancers 21 and 22 have approved
-- entries, dancer 23 is a no-show; user 9 has no part in the event.
begin;
delete from public.events;
delete from public.organizers;
select plan(13);

create function pg_temp.u(n integer) returns uuid language sql immutable
as $$ select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.en(n integer) returns uuid language sql immutable
as $$ select ('ffffffff-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.st() returns uuid language sql immutable
as $$ select 'eeeeeeee-0000-4000-8000-000000000001'::uuid $$;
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
create function pg_temp.score(judge integer, entry integer) returns text language plpgsql as $$
begin
  perform pg_temp.as_user(judge);
  return public.submit_scores(pg_temp.en(entry), pg_temp.st(), '{"Technique":8}', gen_random_uuid()) ->> 'status';
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select pg_temp.u(n), 'user' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[2, 9, 11, 12, 13, 21, 22, 23]) as n;
insert into public.user_roles (user_id, role) values (pg_temp.u(2), 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status) values
  ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(11), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(12), 'head_judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(13), 'host', 'active');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at, judging) values
  ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'Solo', 'solo_stage', 1, 0, 16, now() + interval '20 days',
   '{"method":"criteria","criteria":[{"name":"Technique","max":10,"weight":1}]}');
insert into public.entries (id, category_id, user_id, status) values
  (pg_temp.en(1), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(21), 'approved'),
  (pg_temp.en(2), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(22), 'approved'),
  (pg_temp.en(3), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(23), 'no_show');
insert into public.stages (id, category_id, kind, position, status) values
  (pg_temp.st(), 'dddddddd-0000-4000-8000-000000000001', 'final', 0, 'live');

select pg_temp.as_user(2);
select is(public.stage_progress(pg_temp.st()),
  '{"judges":2,"judges_done":0,"sheets_in":0,"sheets_expected":4}'::jsonb,
  'LIVE-5: the organizer sees two judges and two approved entries, nothing in yet');

select is(pg_temp.score(11, 1), 'saved', 'the first judge scores the first entry');
select pg_temp.as_user(13);
select is(public.stage_progress(pg_temp.st()),
  '{"judges":2,"judges_done":0,"sheets_in":1,"sheets_expected":4}'::jsonb,
  'LIVE-5: the host sees one sheet in; that judge has not finished');

select is(pg_temp.score(11, 2), 'saved', 'the first judge finishes');
select pg_temp.as_user(2);
select is(public.stage_progress(pg_temp.st()) ->> 'judges_done', '1', 'LIVE-5: one judge is done');

select is(pg_temp.score(12, 1) || pg_temp.score(12, 2), 'savedsaved', 'the head judge finishes too');
select pg_temp.as_user(11);
select is(public.stage_progress(pg_temp.st()),
  '{"judges":2,"judges_done":2,"sheets_in":4,"sheets_expected":4}'::jsonb,
  'LIVE-5: a judge of the event can see that everyone is done');

reset role;
update public.event_staff set status = 'invited' where user_id = pg_temp.u(12);
select pg_temp.as_user(2);
select is(public.stage_progress(pg_temp.st()),
  '{"judges":1,"judges_done":1,"sheets_in":2,"sheets_expected":2}'::jsonb,
  'LIVE-5: a judge who is no longer active is not counted');

select pg_temp.as_user(21);
select throws_ok($$select public.stage_progress(pg_temp.st())$$, '42501', null, 'LIVE-5: a dancer cannot see it');
select pg_temp.as_user(9);
select throws_ok($$select public.stage_progress(pg_temp.st())$$, '42501', null, 'LIVE-5: someone outside the event cannot');
select pg_temp.as_anon();
select throws_ok($$select public.stage_progress(pg_temp.st())$$, '42501', null, 'LIVE-5: a visitor cannot call it');
select pg_temp.as_user(2);
select throws_ok($$select public.stage_progress('eeeeeeee-0000-4000-8000-000000000999')$$, 'P0002', null, 'LIVE-5: an unknown stage');
reset role;
select ok(not has_function_privilege('anon', 'public.stage_progress(uuid)', 'execute'),
  'LIVE-5: anonymous has no execute right');

select * from finish();
rollback;

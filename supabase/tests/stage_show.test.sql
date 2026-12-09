-- Running order and opening a stage (JDG-4, AUD-1, AUD-2).
-- Cast: org (user 2) owns the event; judge (11) judges; host (15) runs the show; dancer 21 and 22 have
-- approved entries, dancer 23 has a pending one; user 9 has no part in the event.
begin;
delete from public.events;
delete from public.organizers;
select plan(13);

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
from unnest(array[2, 9, 11, 15, 21, 22, 23]) as n;
update public.profiles set name = v.name from (values (21, 'Asha'), (22, 'Bela'), (23, 'Chitra')) as v (n, name)
where public.profiles.id = pg_temp.u(v.n);
insert into public.user_roles (user_id, role) values (pg_temp.u(2), 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status)
values ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(11), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(15), 'host', 'active');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at, judging)
values ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'Audition', 'audition', 1, 0, 20, now() + interval '20 days', '{}');
insert into public.stages (id, category_id, kind, size, status) values
  ('eeeeeeee-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', 'prelim', null, 'pending'),
  ('eeeeeeee-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000001', 'bracket', 4, 'pending');
insert into public.entries (id, category_id, user_id, status, queue_position) values
  ('ffffffff-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(21), 'approved', 2),
  ('ffffffff-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(22), 'approved', 1),
  ('ffffffff-0000-4000-8000-000000000003', 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(23), 'pending_review', null);

-- Running order.
select pg_temp.as_user(11);
select is((select string_agg(name, ',' order by queue_position) from public.stage_queue('eeeeeeee-0000-4000-8000-000000000001')),
  'Bela,Asha', 'JDG-4: a judge reads the running order, approved entries only, in queue order');
select pg_temp.as_user(15);
select is((select count(*)::integer from public.stage_queue('eeeeeeee-0000-4000-8000-000000000001')), 2, 'AUD-1: the host reads it too');
select pg_temp.as_user(2);
select is((select count(*)::integer from public.stage_queue('eeeeeeee-0000-4000-8000-000000000001')), 2, 'AUD-1: and so does the organizer');
select pg_temp.as_user(9);
select throws_ok($$select * from public.stage_queue('eeeeeeee-0000-4000-8000-000000000001')$$, '42501', null, 'AUD-1: someone outside the event cannot read it');
select pg_temp.as_user(21);
select throws_ok($$select * from public.stage_queue('eeeeeeee-0000-4000-8000-000000000001')$$, '42501', null, 'AUD-1: a dancer cannot read the running order');
select pg_temp.as_anon();
select throws_ok($$select * from public.stage_queue('eeeeeeee-0000-4000-8000-000000000001')$$, '42501', null, 'AUD-1: a visitor cannot call it');

-- Opening and closing a stage.
select pg_temp.as_user(11);
select throws_ok($$select public.set_stage_status('eeeeeeee-0000-4000-8000-000000000001', 'live')$$, '42501', null, 'JDG-4: a judge cannot open a stage');
select pg_temp.as_anon();
select throws_ok($$select public.set_stage_status('eeeeeeee-0000-4000-8000-000000000001', 'live')$$, '42501', null, 'JDG-4: a visitor cannot open a stage');
select pg_temp.as_user(15);
select public.set_stage_status('eeeeeeee-0000-4000-8000-000000000001', 'live');
reset role;
select is((select status from public.stages where id = 'eeeeeeee-0000-4000-8000-000000000001'), 'live', 'JDG-4: the host opens a stage');
select pg_temp.as_user(15);
select throws_ok($$select public.set_stage_status('eeeeeeee-0000-4000-8000-000000000002', 'live')$$, 'P0001', 'A bracket opens when its first battle starts.', 'BAT-3: a bracket is not opened this way');
select throws_ok($$select public.set_stage_status('eeeeeeee-0000-4000-8000-000000000001', 'paused')$$, 'P0001', 'Use live or done.', 'JDG-4: only live or done are allowed');
select public.set_stage_status('eeeeeeee-0000-4000-8000-000000000001', 'done');
reset role;
select is((select status from public.stages where id = 'eeeeeeee-0000-4000-8000-000000000001'), 'done', 'JDG-4: the host closes a stage');
select pg_temp.as_user(15);
select throws_ok($$select public.set_stage_status('eeeeeeee-0000-4000-8000-000000000001', 'live')$$, 'P0001', 'This stage is closed.', 'JDG-4: a closed stage stays closed');

select * from finish();
rollback;

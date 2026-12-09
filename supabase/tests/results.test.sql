-- Results: the organizer ranking, judge sheets, and what the public sees once published (STG-2..4).
-- Cast: org (user 2) owns the event; judges 11, 12, 13; dancers 21, 22; user 9 has no part in it.
-- Criteria: Technique (weight 2) and Musicality (weight 1), both out of 10; highest and lowest dropped.
begin;
delete from public.events;
delete from public.organizers;
select plan(14);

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
from unnest(array[2, 9, 11, 12, 13, 21, 22]) as n;
update public.profiles set name = v.name from (values (11, 'Kaizen'), (12, 'Lumen'), (13, 'Mira'), (21, 'Asha'), (22, 'Bela')) as v (n, name)
where public.profiles.id = pg_temp.u(v.n);
insert into public.user_roles (user_id, role) values (pg_temp.u(2), 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status)
values ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(11), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(12), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(13), 'judge', 'active');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at, judging)
values ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'Solo Stage', 'solo_stage', 1, 0, 20, now() + interval '20 days',
  '{"criteria":[{"name":"Technique","weight":2,"max":10},{"name":"Musicality","weight":1,"max":10}],"drop_high_low":true}');
insert into public.stages (id, category_id, kind, status) values
  ('eeeeeeee-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', 'final', 'done');
insert into public.entries (id, category_id, user_id, status) values
  ('ffffffff-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(21), 'approved'),
  ('ffffffff-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(22), 'approved');
-- Asha: sheet totals 30, 26, 20 (Technique x2 + Musicality). Dropping high and low leaves 26.
-- Bela: 24, 24, 24 and nothing to drop apart from the extremes, so 24.
insert into public.scores (entry_id, stage_id, judge_id, criterion, value, client_id)
select e, 'eeeeeeee-0000-4000-8000-000000000001', pg_temp.u(j), c, v, gen_random_uuid()
from (values
  (1, 11, 'Technique', 10), (1, 11, 'Musicality', 10),
  (1, 12, 'Technique', 9),  (1, 12, 'Musicality', 8),
  (1, 13, 'Technique', 7),  (1, 13, 'Musicality', 6),
  (2, 11, 'Technique', 8),  (2, 11, 'Musicality', 8),
  (2, 12, 'Technique', 8),  (2, 12, 'Musicality', 8),
  (2, 13, 'Technique', 8),  (2, 13, 'Musicality', 8)
) as t (en, j, c, v)
cross join lateral (select ('ffffffff-0000-4000-8000-00000000000' || t.en)::uuid as e) x;
insert into public.stage_penalties (stage_id, entry_id, kind, points)
values ('eeeeeeee-0000-4000-8000-000000000001', 'ffffffff-0000-4000-8000-000000000001', 'overtime', 1);

-- The organizer's ranking.
select pg_temp.as_user(2);
select is((select string_agg(name || ':' || place || ':' || total, ',' order by place) from public.compute_stage_ranking('eeeeeeee-0000-4000-8000-000000000001')),
  'Asha:1:25.00,Bela:2:24.00', 'STG-2: organizer ranking drops high and low, then takes the penalty off (26 - 1 = 25 vs 24)');
select pg_temp.as_user(11);
select throws_ok($$select * from public.compute_stage_ranking('eeeeeeee-0000-4000-8000-000000000001')$$, '42501', null, 'STG-2: a plain judge cannot read the ranking');
select pg_temp.as_user(9);
select throws_ok($$select * from public.stage_sheets('eeeeeeee-0000-4000-8000-000000000001')$$, '42501', null, 'STG-4: someone outside the event cannot read judge sheets');
select pg_temp.as_anon();
select throws_ok($$select * from public.compute_stage_ranking('eeeeeeee-0000-4000-8000-000000000001')$$, '42501', null, 'STG-2: a visitor cannot call the organizer ranking');

-- Judge sheets for the organizer.
select pg_temp.as_user(2);
select is((select count(*)::integer from public.stage_sheets('eeeeeeee-0000-4000-8000-000000000001')), 6, 'STG-4: six judge totals');
select is((select count(*)::integer from public.stage_sheets('eeeeeeee-0000-4000-8000-000000000001') where dropped), 4, 'STG-2: two dropped for each entry');

-- Nothing public until published.
select pg_temp.as_anon();
select is((select count(*)::integer from public.category_results('dddddddd-0000-4000-8000-000000000001')), 0, 'STG-4: nothing is public before it is published');

-- Placements only.
reset role;
update public.categories set results_mode = 'placements' where id = 'dddddddd-0000-4000-8000-000000000001';
select pg_temp.as_anon();
select is((select string_agg(name || ':' || place || ':' || coalesce(total::text, '-') || ':' || coalesce(judges::text, '-'), ',' order by place) from public.category_results('dddddddd-0000-4000-8000-000000000001')),
  'Asha:1:-:-,Bela:2:-:-', 'STG-4: placements show the order and no totals or judge sheets');

-- Totals.
reset role;
update public.categories set results_mode = 'totals' where id = 'dddddddd-0000-4000-8000-000000000001';
select pg_temp.as_anon();
select is((select string_agg(name || ':' || total || ':' || coalesce(judges::text, '-'), ',' order by place) from public.category_results('dddddddd-0000-4000-8000-000000000001')),
  'Asha:25.00:-,Bela:24.00:-', 'STG-4: totals show the totals, penalty already off, and no judge sheets');

-- Full sheets.
reset role;
update public.categories set results_mode = 'full' where id = 'dddddddd-0000-4000-8000-000000000001';
select pg_temp.as_anon();
select is((select jsonb_array_length(judges) from public.category_results('dddddddd-0000-4000-8000-000000000001') where name = 'Asha'), 3, 'STG-4: full sheets list every judge');
select is((select (judges -> 0 ->> 'judge') from public.category_results('dddddddd-0000-4000-8000-000000000001') where name = 'Asha'), 'Kaizen', 'STG-4: judges are named');
select is((select count(*)::integer from public.category_results('dddddddd-0000-4000-8000-000000000001')), 2, 'STG-4: a visitor reads the published results');

-- Hidden events stay hidden.
reset role;
update public.events set hidden = true, hidden_reason = 'test' where id = 'cccccccc-0000-4000-8000-000000000001';
select pg_temp.as_anon();
select is((select count(*)::integer from public.category_results('dddddddd-0000-4000-8000-000000000001')), 0, 'STG-4: a hidden event shows no results');
select pg_temp.as_user(9);
select is((select count(*)::integer from public.category_results('dddddddd-0000-4000-8000-000000000001')), 0, 'STG-4: nor to a signed-in stranger');

select * from finish();
rollback;

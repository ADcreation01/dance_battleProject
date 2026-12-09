-- Score sheets, penalties, stage ranking and auditions (JDG-4, STG-1, STG-2, STG-3, AUD-1, AUD-2, AUD-4).
-- Cast: org1 owns the event; j1..j3 (users 11-13) judge; the head judge (user 14) is also a judge;
-- the host (user 15) runs the show; dancers 21-25 have approved entries.
--
-- The ranking fixture in category 1 is the same one lib/scoring/ranking.test.ts checks, so the SQL
-- and the TypeScript can never disagree (STG-2, STG-3).
begin;
-- Start from an empty catalogue: the development seed (supabase/seed.sql) is rolled back with the test.
delete from public.events;
delete from public.organizers;
select plan(64);

create function pg_temp.u(n integer) returns uuid language sql immutable
as $$ select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.en(n integer) returns uuid language sql immutable
as $$ select ('ffffffff-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.st(n integer) returns uuid language sql immutable
as $$ select ('eeeeeeee-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.cid(n integer) returns uuid language sql immutable
as $$ select ('99999999-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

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
create function pg_temp.as_owner() returns void language plpgsql as $$
begin
  reset role;
end $$;
-- A judge sends a full sheet for an entry of category 1.
create function pg_temp.score(j integer, e integer, tech numeric, mus numeric) returns text language plpgsql as $$
begin
  perform pg_temp.as_user(j);
  return public.submit_scores(pg_temp.en(e), pg_temp.st(1), jsonb_build_object('Technique', tech, 'Musicality', mus), pg_temp.cid(e * 10 + j - 10)) ->> 'status';
end $$;
-- A judge sends an audition decision.
create function pg_temp.decide(j integer, e integer, st integer, decision jsonb, c integer) returns text language plpgsql as $$
begin
  perform pg_temp.as_user(j);
  return public.submit_audition_decision(pg_temp.en(e), pg_temp.st(st), decision, pg_temp.cid(c)) ->> 'status';
end $$;

-- Fixtures, made as the database owner.
insert into auth.users (id, email, aud, role, instance_id)
select pg_temp.u(n), 'user' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[2, 9, 11, 12, 13, 14, 15, 21, 22, 23, 24, 25]) as n;
update public.profiles set name = v.name from (values (21, 'Asha'), (22, 'Bela'), (23, 'Chitra'), (24, 'Dev'), (25, 'Esha')) as v (n, name)
where public.profiles.id = pg_temp.u(v.n);
insert into public.user_roles (user_id, role) values (pg_temp.u(2), 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status)
values ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(11), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(12), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(13), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(14), 'head_judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(15), 'host', 'active');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at, judging) values
  ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'Solo stage', 'solo_stage', 1, 30000, 20, now() + interval '20 days',
    '{"criteria":[{"name":"Technique","weight":2,"max":10},{"name":"Musicality","weight":1,"max":10}],"drop_high_low":true,"tie_break":"Technique"}'),
  ('dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', 'Audition', 'audition', 1, 0, 20, now() + interval '20 days',
    '{"decision_type":"pass_fail","performance_seconds":90}'),
  ('dddddddd-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000001', 'Points audition', 'audition', 1, 0, 20, now() + interval '20 days',
    '{"decision_type":"points"}'),
  ('dddddddd-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000001', 'Rank audition', 'audition', 1, 0, 20, now() + interval '20 days',
    '{"decision_type":"running_rank"}');
insert into public.stages (id, category_id, kind, status) values
  (pg_temp.st(1), 'dddddddd-0000-4000-8000-000000000001', 'prelim', 'live'),
  (pg_temp.st(2), 'dddddddd-0000-4000-8000-000000000002', 'prelim', 'pending'),
  (pg_temp.st(3), 'dddddddd-0000-4000-8000-000000000003', 'prelim', 'live'),
  (pg_temp.st(4), 'dddddddd-0000-4000-8000-000000000004', 'prelim', 'live'),
  (pg_temp.st(5), 'dddddddd-0000-4000-8000-000000000001', 'prelim', 'pending');
insert into public.entries (id, category_id, user_id, status, queue_position, queue_status) values
  (pg_temp.en(1), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(21), 'approved', null, 'waiting'),
  (pg_temp.en(2), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(22), 'approved', null, 'waiting'),
  (pg_temp.en(3), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(23), 'approved', null, 'waiting'),
  (pg_temp.en(4), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(24), 'approved', null, 'waiting'),
  (pg_temp.en(5), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(25), 'approved', null, 'waiting'),
  (pg_temp.en(31), 'dddddddd-0000-4000-8000-000000000002', pg_temp.u(21), 'approved', 1, 'waiting'),
  (pg_temp.en(32), 'dddddddd-0000-4000-8000-000000000002', pg_temp.u(22), 'approved', 2, 'waiting'),
  (pg_temp.en(33), 'dddddddd-0000-4000-8000-000000000002', pg_temp.u(23), 'approved', 3, 'waiting'),
  (pg_temp.en(41), 'dddddddd-0000-4000-8000-000000000003', pg_temp.u(21), 'approved', 1, 'done'),
  (pg_temp.en(42), 'dddddddd-0000-4000-8000-000000000003', pg_temp.u(22), 'approved', 2, 'done'),
  (pg_temp.en(51), 'dddddddd-0000-4000-8000-000000000004', pg_temp.u(21), 'approved', 1, 'done'),
  (pg_temp.en(52), 'dddddddd-0000-4000-8000-000000000004', pg_temp.u(22), 'approved', 2, 'done');

-- ---- Score sheet (JDG-4) --------------------------------------------------------------------
select pg_temp.as_user(21);
select throws_ok($$select public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":8,"Musicality":6}', pg_temp.cid(1))$$,
  '42501', 'You are not a judge for this event.', 'JDG-4: a dancer cannot score');
select pg_temp.as_user(9);
select throws_ok($$select public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":8,"Musicality":6}', pg_temp.cid(1))$$,
  '42501', 'You are not a judge for this event.', 'JDG-4: an outsider cannot score');
select pg_temp.as_anon();
select throws_ok($$select public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":8,"Musicality":6}', pg_temp.cid(1))$$,
  '42501', 'permission denied for function submit_scores', 'JDG-4: anonymous visitors cannot call submit_scores');
select pg_temp.as_user(11);
select throws_ok($$select public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Flair":5,"Technique":8,"Musicality":6}', pg_temp.cid(1))$$,
  'P0001', 'We do not know the criterion Flair.', 'JDG-4: a criterion that is not on the sheet is refused');
select throws_ok($$select public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":8}', pg_temp.cid(1))$$,
  'P0001', 'Score every criterion before you submit.', 'JDG-4: every criterion must be scored');
select throws_ok($$select public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":11,"Musicality":6}', pg_temp.cid(1))$$,
  'P0001', 'Technique must be between 0 and 10.', 'JDG-4: a score above the maximum is refused');
select throws_ok($$select public.submit_scores(pg_temp.en(31), pg_temp.st(1), '{"Technique":8,"Musicality":6}', pg_temp.cid(1))$$,
  'P0002', 'We could not find this entry in this stage.', 'JDG-4: an entry from another category is refused');
select is(public.submit_scores(pg_temp.en(1), pg_temp.st(5), '{"Technique":8,"Musicality":6}', pg_temp.cid(1)) ->> 'status', 'late',
  'JDG-4: a sheet for a stage that is not live is not counted');
select is((public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":8,"Musicality":6}', pg_temp.cid(11)) ->> 'total')::numeric, 22::numeric,
  'JDG-4: a saved sheet shows the weighted total (8 x 2 + 6)');
select is(public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":8,"Musicality":6}', pg_temp.cid(11)) ->> 'status', 'duplicate',
  'JDG-4: sending the same sheet again counts once');
select is(public.submit_scores(pg_temp.en(1), pg_temp.st(1), '{"Technique":9,"Musicality":9}', pg_temp.cid(99)) ->> 'status', 'already',
  'JDG-4: a second sheet for the same entry is not counted');

-- Everyone else's sheets (technique, musicality). Entry 5 repeats entry 3 exactly; entry 4 is not scored.
select pg_temp.score(12, 1, 9, 7); select pg_temp.score(13, 1, 7, 5); select pg_temp.score(14, 1, 8, 8);
select pg_temp.score(11, 2, 10, 4); select pg_temp.score(12, 2, 7, 7); select pg_temp.score(13, 2, 8, 8); select pg_temp.score(14, 2, 9, 3);
select pg_temp.score(11, 3, 9, 5); select pg_temp.score(12, 3, 8, 6); select pg_temp.score(13, 3, 7, 8); select pg_temp.score(14, 3, 8, 7);
select pg_temp.score(11, 5, 9, 5); select pg_temp.score(12, 5, 8, 6); select pg_temp.score(13, 5, 7, 8); select pg_temp.score(14, 5, 8, 7);

select pg_temp.as_owner();
select is((select count(*)::int from public.scores where stage_id = pg_temp.st(1)), 32, 'JDG-4: sixteen sheets of two criteria are stored');
select pg_temp.as_user(12);
select is((select count(*)::int from public.scores), 8, 'JDG-4: a judge reads only their own sheets');
select pg_temp.as_anon();
select is((select count(*)::int from public.scores), 0, 'JDG-4: the crowd reads no sheets before they are published');
select pg_temp.as_user(14);
select is((select count(*)::int from public.scores), 32, 'JDG-4: the head judge reads every sheet');
select pg_temp.as_user(11);
select throws_ok($$insert into public.scores (entry_id, stage_id, judge_id, criterion, value, client_id) values (pg_temp.en(4), pg_temp.st(1), pg_temp.u(11), 'Technique', 9, gen_random_uuid())$$,
  '42501', null, 'JDG-4: a judge cannot write a score directly');

-- ---- Penalties (STG-1) ----------------------------------------------------------------------
select throws_ok($$select public.set_penalty(pg_temp.st(1), pg_temp.en(1), 'overtime', 1.5)$$,
  '42501', 'Only the organizer team or head judge can set a penalty.', 'STG-1: an ordinary judge cannot set a penalty');
select pg_temp.as_anon();
select throws_ok($$select public.set_penalty(pg_temp.st(1), pg_temp.en(1), 'overtime', 1.5)$$,
  '42501', 'permission denied for function set_penalty', 'STG-1: anonymous visitors cannot call set_penalty');
select pg_temp.as_user(14);
select throws_ok($$select public.set_penalty(pg_temp.st(1), pg_temp.en(1), 'spilled drink', 1.5)$$,
  'P0001', 'Pick overtime, props, fall or other.', 'STG-1: a penalty must be one of the known kinds');
select lives_ok($$select public.set_penalty(pg_temp.st(1), pg_temp.en(1), 'overtime', 1.5)$$, 'STG-1: the head judge sets an overtime penalty');
select lives_ok($$select public.set_penalty(pg_temp.st(1), pg_temp.en(1), 'fall', 2)$$, 'STG-1: a second penalty of another kind');
select lives_ok($$select public.set_penalty(pg_temp.st(1), pg_temp.en(1), 'fall', 0)$$, 'STG-1: a penalty is cleared by setting it to 0');
select is((select count(*)::int from public.stage_penalties), 1, 'STG-1: only the overtime penalty is left');
select pg_temp.as_user(11);
select is((select count(*)::int from public.stage_penalties), 0, 'STG-1: an ordinary judge cannot read penalties');

-- ---- Ranking (STG-2, STG-3) -----------------------------------------------------------------
select throws_ok($$select * from public.compute_stage_ranking(pg_temp.st(1))$$,
  '42501', 'Only the organizer team or head judge can see the ranking.', 'STG-2: an ordinary judge cannot read the ranking');
select pg_temp.as_anon();
select throws_ok($$select * from public.compute_stage_ranking(pg_temp.st(1))$$,
  '42501', 'permission denied for function compute_stage_ranking', 'STG-2: anonymous visitors cannot call compute_stage_ranking');
select pg_temp.as_user(14);
select is((select string_agg(r.name || ':' || r.place || ':' || r.total || ':' || case when r.tied then 't' else 'f' end, ',' order by r.place, r.name)
  from public.compute_stage_ranking(pg_temp.st(1)) r),
  'Bela:1:22.50:f,Chitra:2:22.50:t,Esha:2:22.50:t,Asha:4:21.50:f,Dev:5:0.00:f',
  'STG-2, STG-3: drop high and low, tie-break criterion, shared place when still level, penalty off, unscored last');
select is((select r.average || '/' || r.penalty || '/' || r.total from public.compute_stage_ranking(pg_temp.st(1)) r where r.name = 'Asha'),
  '23.00/1.50/21.50', 'STG-2: the average before the penalty, the penalty, and the total');
select pg_temp.as_user(2);
select is((select count(*)::int from public.compute_stage_ranking(pg_temp.st(1))), 5, 'STG-2: the organizer team reads the ranking too');

-- ---- Audition queue (AUD-1) -----------------------------------------------------------------
select pg_temp.as_user(11);
select throws_ok($$select public.call_next_audition(pg_temp.st(2))$$,
  '42501', 'Only the organizer team or host can run the show.', 'AUD-1: a judge cannot call the next artist');
select pg_temp.as_anon();
select throws_ok($$select public.call_next_audition(pg_temp.st(2))$$,
  '42501', 'permission denied for function call_next_audition', 'AUD-1: anonymous visitors cannot call call_next_audition');
select pg_temp.as_user(15);
select is(public.call_next_audition(pg_temp.st(2)), pg_temp.en(31), 'AUD-1: the host calls the first artist');
select pg_temp.as_owner();
select ok((select entry_id = pg_temp.en(31) and screen = 'audition' and timer_ends_at = now() + interval '90 seconds'
  from public.live_state where event_id = 'cccccccc-0000-4000-8000-000000000001'), 'AUD-1: every screen shows the artist with a 90 second clock');
select is((select status from public.stages where id = pg_temp.st(2)), 'live', 'AUD-1: calling the first artist starts the stage');

-- ---- Audition decisions (AUD-2) -------------------------------------------------------------
select throws_ok($$select public.submit_audition_decision(pg_temp.en(32), pg_temp.st(2), '{"decision":"pass"}', pg_temp.cid(1))$$,
  '42501', 'You are not a judge for this event.', 'AUD-2: the host is not a judge and cannot decide');
select pg_temp.as_user(11);
select throws_ok($$select public.submit_audition_decision(pg_temp.en(32), pg_temp.st(2), '{"decision":"pass"}', pg_temp.cid(1))$$,
  'P0001', 'This artist has not performed yet.', 'AUD-2: a judge cannot decide on an artist who has not performed');
select throws_ok($$select public.submit_audition_decision(pg_temp.en(31), pg_temp.st(2), '{"points":80}', pg_temp.cid(1))$$,
  'P0001', 'Choose pass or fail.', 'AUD-2: a pass or fail audition needs pass or fail');
select is(public.submit_audition_decision(pg_temp.en(31), pg_temp.st(2), '{"decision":"pass"}', pg_temp.cid(2)) ->> 'status', 'saved', 'AUD-2: a judge passes the artist on stage');
select is(public.submit_audition_decision(pg_temp.en(31), pg_temp.st(2), '{"decision":"pass"}', pg_temp.cid(2)) ->> 'status', 'duplicate', 'AUD-2: sending it again counts once');
select is(public.submit_audition_decision(pg_temp.en(31), pg_temp.st(2), '{"decision":"fail"}', pg_temp.cid(3)) ->> 'status', 'already', 'AUD-2: a pass or fail decision is final');
select throws_ok($$insert into public.audition_decisions (entry_id, stage_id, judge_id, decision, client_id) values (pg_temp.en(31), pg_temp.st(2), pg_temp.u(11), 'pass', gen_random_uuid())$$,
  '42501', null, 'AUD-2: a judge cannot write a decision directly');

-- ---- Queue moves on (AUD-1) -----------------------------------------------------------------
select pg_temp.as_user(15);
select is(public.call_next_audition(pg_temp.st(2)), pg_temp.en(32), 'AUD-1: the next call moves on to the second artist');
select pg_temp.as_user(11);
select throws_ok($$select public.mark_absent(pg_temp.en(32))$$,
  '42501', 'Only the organizer team or host can run the show.', 'AUD-1: a judge cannot mark an artist absent');
select pg_temp.as_user(15);
select lives_ok($$select public.mark_absent(pg_temp.en(32))$$, 'AUD-1: the host marks the artist on stage absent');
select pg_temp.as_owner();
select ok((select queue_status = 'absent' and queue_position = 4 from public.entries where id = pg_temp.en(32)), 'AUD-1: the absent artist goes to the end of the queue');
select ok((select entry_id is null and timer_ends_at is null from public.live_state where event_id = 'cccccccc-0000-4000-8000-000000000001'), 'AUD-1: the stage is empty and the clock stops');
select pg_temp.as_user(11);
select throws_ok($$select public.submit_audition_decision(pg_temp.en(32), pg_temp.st(2), '{"decision":"pass"}', pg_temp.cid(4))$$,
  'P0001', 'This artist did not perform.', 'AUD-2: an absent artist cannot be judged');
select pg_temp.as_user(15);
select is(public.call_next_audition(pg_temp.st(2)), pg_temp.en(33), 'AUD-1: the absent artist is skipped');
select lives_ok($$select public.reinstate_absent(pg_temp.en(32))$$, 'AUD-1: the host puts the late artist back in the queue');
select throws_ok($$select public.reinstate_absent(pg_temp.en(32))$$,
  'P0001', 'This artist is not marked absent.', 'AUD-1: only an absent artist can be put back');
select is(public.call_next_audition(pg_temp.st(2)), pg_temp.en(32), 'AUD-1: the late artist is called after the others');
select is(public.call_next_audition(pg_temp.st(2)), null::uuid, 'AUD-1: when the queue is finished nobody is called');
select pg_temp.as_owner();
select is((select string_agg(queue_status, ',' order by queue_position) from public.entries where category_id = 'dddddddd-0000-4000-8000-000000000002'),
  'done,done,done', 'AUD-1: all three artists are done');

-- ---- Combining decisions (AUD-4) ------------------------------------------------------------
-- Artist 31 (Asha): pass, pass, pass, fail. Artist 32 (Bela): pass, pass, fail, pass.
-- Artist 33 (Chitra): pass, fail, pass, fail, a split that the head judge (the last) settles as fail.
select pg_temp.decide(12, 31, 2, '{"decision":"pass"}', 10); select pg_temp.decide(13, 31, 2, '{"decision":"pass"}', 11); select pg_temp.decide(14, 31, 2, '{"decision":"fail"}', 12);
select pg_temp.decide(11, 32, 2, '{"decision":"pass"}', 13); select pg_temp.decide(12, 32, 2, '{"decision":"pass"}', 14); select pg_temp.decide(13, 32, 2, '{"decision":"fail"}', 15); select pg_temp.decide(14, 32, 2, '{"decision":"pass"}', 16);
select pg_temp.decide(11, 33, 2, '{"decision":"pass"}', 17); select pg_temp.decide(12, 33, 2, '{"decision":"fail"}', 18); select pg_temp.decide(13, 33, 2, '{"decision":"pass"}', 19); select pg_temp.decide(14, 33, 2, '{"decision":"fail"}', 20);
select pg_temp.as_user(12);
select is((select count(*)::int from public.audition_decisions), 3, 'AUD-3: a judge reads only their own decisions');
select pg_temp.as_anon();
select is((select count(*)::int from public.audition_decisions), 0, 'AUD-3: the crowd reads no decisions');
select throws_ok($$select * from public.compute_audition_result(pg_temp.st(2))$$,
  '42501', 'permission denied for function compute_audition_result', 'AUD-4: anonymous visitors cannot call compute_audition_result');
select pg_temp.as_user(11);
select throws_ok($$select * from public.compute_audition_result(pg_temp.st(2))$$,
  '42501', 'Only the organizer team or head judge can see the result.', 'AUD-4: an ordinary judge cannot read the result');
select pg_temp.as_user(14);
select is((select string_agg(r.name || ':' || r.outcome, ',' order by r.name) from public.compute_audition_result(pg_temp.st(2)) r),
  'Asha:pass,Bela:pass,Chitra:fail', 'AUD-4: most judges decide, and the head judge breaks the 2-2 split');

-- Points: Asha 80, 90, 70, 80 (average 80). Bela 85 from everyone.
select pg_temp.as_user(11);
select throws_ok($$select public.submit_audition_decision(pg_temp.en(41), pg_temp.st(3), '{"points":101}', pg_temp.cid(30))$$,
  'P0001', 'Give points from 0 to 100.', 'AUD-2: points go from 0 to 100');
select pg_temp.decide(11, 41, 3, '{"points":80}', 31); select pg_temp.decide(12, 41, 3, '{"points":90}', 32); select pg_temp.decide(13, 41, 3, '{"points":70}', 33); select pg_temp.decide(14, 41, 3, '{"points":80}', 34);
select pg_temp.decide(11, 42, 3, '{"points":85}', 35); select pg_temp.decide(12, 42, 3, '{"points":85}', 36); select pg_temp.decide(13, 42, 3, '{"points":85}', 37); select pg_temp.decide(14, 42, 3, '{"points":85}', 38);
select pg_temp.as_user(14);
select is((select string_agg(r.name || ':' || r.score || ':' || r.place, ',' order by r.place) from public.compute_audition_result(pg_temp.st(3)) r),
  'Bela:85.00:1,Asha:80.00:2', 'AUD-4: points are averaged and ranked');

-- Running rank: Asha 1, 2, 1, 2 and Bela 2, 1, 2, 1 both average 1.5; the head judge ranks Bela first.
select pg_temp.as_user(11);
select throws_ok($$select public.submit_audition_decision(pg_temp.en(51), pg_temp.st(4), '{"rank_position":0}', pg_temp.cid(40))$$,
  'P0001', 'Give a rank of 1 or more.', 'AUD-2: a rank starts at 1');
select is(public.submit_audition_decision(pg_temp.en(51), pg_temp.st(4), '{"rank_position":2}', pg_temp.cid(41)) ->> 'status', 'saved', 'AUD-2: a judge drops an artist into their list');
select is(public.submit_audition_decision(pg_temp.en(51), pg_temp.st(4), '{"rank_position":1}', pg_temp.cid(42)) ->> 'status', 'updated', 'AUD-2: moving the artist in the list updates the rank');
select pg_temp.decide(12, 51, 4, '{"rank_position":2}', 43); select pg_temp.decide(13, 51, 4, '{"rank_position":1}', 44); select pg_temp.decide(14, 51, 4, '{"rank_position":2}', 45);
select pg_temp.decide(11, 52, 4, '{"rank_position":2}', 46); select pg_temp.decide(12, 52, 4, '{"rank_position":1}', 47); select pg_temp.decide(13, 52, 4, '{"rank_position":2}', 48); select pg_temp.decide(14, 52, 4, '{"rank_position":1}', 49);
select pg_temp.as_user(14);
select is((select string_agg(r.name || ':' || r.score || ':' || r.place, ',' order by r.place) from public.compute_audition_result(pg_temp.st(4)) r),
  'Bela:1.50:1,Asha:1.50:2', 'AUD-4: ranks are averaged and the head judge breaks the tie');

select * from finish();
rollback;

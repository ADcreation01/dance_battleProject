-- Brackets, votes, round closing, walkovers and live state (BAT-2, BAT-3, BAT-5, JDG-3, JDG-5, LIVE-1).
-- Cast: org1 owns the event; j1, j2, j3 are judges; host runs the show; d1..d4 are dancers with
-- approved entries; outsider has no part in the event.
begin;
-- Start from an empty catalogue: the development seed (supabase/seed.sql) is rolled back with the test.
delete from public.events;
delete from public.organizers;
select plan(86);

create function pg_temp.u(n integer) returns uuid language sql immutable
as $$ select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.en(n integer) returns uuid language sql immutable
as $$ select ('ffffffff-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.st(n integer) returns uuid language sql immutable
as $$ select ('eeeeeeee-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.cid(n integer) returns uuid language sql immutable
as $$ select ('99999999-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.slot(p_stage uuid, p_slot integer) returns uuid language sql stable
as $$ select id from public.battles where stage_id = p_stage and slot = p_slot $$;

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

-- Fixtures, made as the database owner. User numbers: 2 org1, 9 outsider, 11-13 judges, 14 host,
-- 21-25 dancers.
insert into auth.users (id, email, aud, role, instance_id)
select pg_temp.u(n), 'user' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[2, 9, 11, 12, 13, 14, 21, 22, 23, 24, 25]) as n;
insert into public.user_roles (user_id, role) values (pg_temp.u(2), 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status)
values ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '1v1 Breaking', '1v1', 1, 30000, 20, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', '1v1 Popping', '1v1', 1, 30000, 20, now() + interval '20 days');
insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(11), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(12), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(13), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(14), 'host', 'active');
insert into public.entries (id, category_id, user_id, status) values
  (pg_temp.en(1), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(21), 'approved'),
  (pg_temp.en(2), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(22), 'approved'),
  (pg_temp.en(3), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(23), 'approved'),
  (pg_temp.en(4), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(24), 'approved'),
  (pg_temp.en(5), 'dddddddd-0000-4000-8000-000000000001', pg_temp.u(25), 'pending_payment'),
  (pg_temp.en(6), 'dddddddd-0000-4000-8000-000000000002', pg_temp.u(21), 'approved');
insert into public.stages (id, category_id, kind) values
  (pg_temp.st(1), 'dddddddd-0000-4000-8000-000000000001', 'bracket'),
  (pg_temp.st(2), 'dddddddd-0000-4000-8000-000000000001', 'bracket');

-- ---- Seeding (BAT-2) ------------------------------------------------------------------------
select pg_temp.as_user(9);
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$,
  '42501', 'Only the organizer team can seed a bracket.', 'BAT-2: an outsider cannot seed a bracket');
select pg_temp.as_user(11);
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$,
  '42501', 'Only the organizer team can seed a bracket.', 'BAT-2: a judge cannot seed a bracket');
select pg_temp.as_user(14);
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$,
  '42501', 'Only the organizer team can seed a bracket.', 'BAT-2: the host runs the show but cannot seed a bracket');
select pg_temp.as_anon();
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$,
  '42501', 'permission denied for function seed_bracket', 'BAT-2: anonymous visitors cannot call seed_bracket');
select pg_temp.as_user(2);
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3)])$$,
  'P0001', 'Pick 4, 8, 16 or 32 entries for a bracket.', 'BAT-2: three entries do not make a bracket');
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(3)])$$,
  'P0001', 'Each entry can be in the bracket only once.', 'BAT-2: an entry cannot be seeded twice');
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(5)])$$,
  'P0001', 'Only approved entries from this category can be seeded.', 'BAT-2: an entry that has not paid cannot be seeded');
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(6)])$$,
  'P0001', 'Only approved entries from this category can be seeded.', 'BAT-2: an entry from another category cannot be seeded');
select lives_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$,
  'BAT-2: the organizer seeds four entries');

select pg_temp.as_owner();
select is((select count(*)::int from public.battles where stage_id = pg_temp.st(1)), 3, 'BAT-2: four entries make three battles');
select is((select entry_a || '/' || entry_b from public.battles where stage_id = pg_temp.st(1) and slot = 0),
  pg_temp.en(1) || '/' || pg_temp.en(4), 'BAT-2: seed 1 meets seed 4');
select is((select entry_a || '/' || entry_b from public.battles where stage_id = pg_temp.st(1) and slot = 1),
  pg_temp.en(2) || '/' || pg_temp.en(3), 'BAT-2: seed 2 meets seed 3');
select is((select rounds from public.battles where stage_id = pg_temp.st(1) and slot = 0), 2, 'BAT-3: a battle defaults to 2 rounds');
select is((select rounds from public.battles where stage_id = pg_temp.st(1) and slot = 2), 3, 'BAT-3: the final defaults to 3 rounds');
select is((select seed from public.entries where id = pg_temp.en(3)), 3, 'BAT-2: the seed is stored on the entry');

select pg_temp.as_user(2);
select lives_ok($$select public.swap_bracket_entries(pg_temp.st(1), pg_temp.en(1), pg_temp.en(2))$$, 'BAT-2: the organizer swaps two slots before the start');
select pg_temp.as_owner();
select is((select entry_a || '/' || entry_b from public.battles where stage_id = pg_temp.st(1) and slot = 0),
  pg_temp.en(2) || '/' || pg_temp.en(4), 'BAT-2: the swap moved seed 2 into the first battle');
select pg_temp.as_user(2);
select lives_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$, 'BAT-2: seeding again before the start resets the bracket');

-- ---- Starting a battle ----------------------------------------------------------------------
select pg_temp.as_user(11);
select throws_ok($$select public.start_battle(pg_temp.slot(pg_temp.st(1), 0))$$,
  '42501', 'Only the organizer team or host can run the show.', 'LIVE-1: a judge cannot start a battle');
select pg_temp.as_user(14);
select throws_ok($$select public.start_battle(pg_temp.slot(pg_temp.st(1), 2))$$,
  'P0001', 'Both sides must be known before the battle starts.', 'LIVE-1: the final cannot start before its sides are known');
select lives_ok($$select public.start_battle(pg_temp.slot(pg_temp.st(1), 0))$$, 'LIVE-1: the host starts the first battle');
select throws_ok($$select public.start_battle(pg_temp.slot(pg_temp.st(1), 0))$$,
  'P0001', 'This battle has already started.', 'LIVE-1: a battle cannot start twice');
select pg_temp.as_owner();
select is((select status from public.battles where id = pg_temp.slot(pg_temp.st(1), 0)), 'live', 'LIVE-1: the battle is live');
select is((select battle_id from public.live_state where event_id = 'cccccccc-0000-4000-8000-000000000001'),
  pg_temp.slot(pg_temp.st(1), 0), 'LIVE-1: every screen is pointed at this battle');
select pg_temp.as_user(2);
select throws_ok($$select public.seed_bracket(pg_temp.st(1), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$,
  'P0001', 'The bracket has already started.', 'BAT-2: a started bracket cannot be reseeded');

-- ---- Votes (JDG-3, JDG-5) -------------------------------------------------------------------
select pg_temp.as_user(21);
select throws_ok($$select public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'a', pg_temp.cid(1))$$,
  '42501', 'You are not a judge for this event.', 'JDG-3: a dancer cannot vote');
select pg_temp.as_anon();
select throws_ok($$select public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'a', pg_temp.cid(1))$$,
  '42501', 'permission denied for function submit_vote', 'JDG-3: anonymous visitors cannot call submit_vote');
select pg_temp.as_user(11);
select throws_ok($$select public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'x', pg_temp.cid(1))$$,
  'P0001', 'Pick left, right or tie.', 'JDG-3: a vote must be left, right or tie');
select is(public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'a', pg_temp.cid(1)) ->> 'status', 'saved', 'JDG-3: a judge''s vote is saved');
select is(public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'a', pg_temp.cid(1)) ->> 'status', 'duplicate', 'JDG-3: sending the same vote again counts once');
select is(public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'b', pg_temp.cid(2)) ->> 'status', 'already', 'JDG-3: a second vote in the same round is not counted');
select is(public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 2, 'a', pg_temp.cid(3)) ->> 'status', 'late', 'JDG-3: a vote for a round that is not current is not counted');
select is((select count(*)::int from public.votes), 1, 'JDG-5: a judge reads their own vote');
select is((public.battle_progress(pg_temp.slot(pg_temp.st(1), 0)) ->> 'votes_in')::int, 1, 'JDG-5: the progress shows how many have voted');
select is((public.battle_progress(pg_temp.slot(pg_temp.st(1), 0)) ->> 'judges')::int, 3, 'JDG-5: the progress shows how many judges there are');
select pg_temp.as_user(12);
select is((select count(*)::int from public.votes), 0, 'JDG-5: another judge cannot see the vote before the round closes');
select pg_temp.as_anon();
select is((select count(*)::int from public.votes), 0, 'JDG-5: the crowd cannot see the vote before the round closes');
select pg_temp.as_user(9);
select throws_ok($$select public.battle_progress(pg_temp.slot(pg_temp.st(1), 0))$$,
  '42501', 'Only the judges and the organizer team can see this.', 'JDG-5: an outsider cannot see the progress');
select pg_temp.as_user(12);
select is(public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'a', pg_temp.cid(4)) ->> 'status', 'saved', 'JDG-3: the second judge votes');
select pg_temp.as_user(13);
select is(public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'b', pg_temp.cid(5)) ->> 'status', 'saved', 'JDG-3: the last judge votes and the round closes');

select pg_temp.as_owner();
select is((select a_votes || '-' || b_votes || '-' || tie_votes || ' ' || result from public.battle_rounds
  where battle_id = pg_temp.slot(pg_temp.st(1), 0) and round = 1), '2-1-0 a', 'BAT-3: the round is counted by majority');
select ok((select reveal and status = 'live' and winner is null from public.battles where id = pg_temp.slot(pg_temp.st(1), 0)),
  'BAT-3: after one round of two nobody has won yet, and the votes are shown');
select pg_temp.as_user(12);
select is((select count(*)::int from public.votes), 3, 'JDG-5: once the round closes every judge sees all three votes');
select pg_temp.as_anon();
select is((select count(*)::int from public.votes), 3, 'JDG-5: the crowd sees all three votes together');
select is((select count(*)::int from public.battle_rounds), 1, 'JDG-5: the crowd sees the round result');
select pg_temp.as_user(11);
select is(public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 1, 'a', pg_temp.cid(6)) ->> 'status', 'late', 'JDG-3: a vote after the round closed is not counted');
select throws_ok($$select public.next_round(pg_temp.slot(pg_temp.st(1), 0))$$,
  '42501', 'Only the organizer team or host can run the show.', 'LIVE-1: a judge cannot move to the next round');
select throws_ok($$insert into public.votes (battle_id, round, judge_id, choice, client_id) values (pg_temp.slot(pg_temp.st(1), 0), 2, pg_temp.u(11), 'a', gen_random_uuid())$$,
  '42501', null, 'JDG-3: a judge cannot write a vote directly');
select throws_ok($$update public.battles set winner = entry_a where id = pg_temp.slot(pg_temp.st(1), 0)$$,
  '42501', null, 'BAT-3: a judge cannot pick a winner directly');
select pg_temp.as_user(14);
select is(public.next_round(pg_temp.slot(pg_temp.st(1), 0)), 2, 'LIVE-1: the host moves to round 2');
select pg_temp.as_owner();
select ok((select not reveal and current_round = 2 from public.battles where id = pg_temp.slot(pg_temp.st(1), 0)), 'LIVE-1: round 2 hides the votes again');
select is((select round from public.live_state where event_id = 'cccccccc-0000-4000-8000-000000000001'), 2, 'LIVE-1: every screen moves to round 2');

select pg_temp.as_user(11);
select public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 2, 'a', pg_temp.cid(7));
select pg_temp.as_user(12);
select public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 2, 'a', pg_temp.cid(8));
select pg_temp.as_user(13);
select public.submit_vote(pg_temp.slot(pg_temp.st(1), 0), 2, 'b', pg_temp.cid(9));
select pg_temp.as_owner();
select is((select winner from public.battles where id = pg_temp.slot(pg_temp.st(1), 0)), pg_temp.en(1), 'BAT-3: winning both rounds decides the battle');
select is((select status from public.battles where id = pg_temp.slot(pg_temp.st(1), 0)), 'decided', 'BAT-3: the battle is decided');
select is((select entry_a from public.battles where id = pg_temp.slot(pg_temp.st(1), 2)), pg_temp.en(1), 'BAT-3: the winner advances to the final');

-- ---- Extension round (BAT-3): one round each, then a deciding round ---------------------------
select pg_temp.as_user(14);
select lives_ok($$select public.start_battle(pg_temp.slot(pg_temp.st(1), 1))$$, 'LIVE-1: the host starts the second battle');
select pg_temp.as_user(11); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 1, 'a', pg_temp.cid(10));
select pg_temp.as_user(12); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 1, 'a', pg_temp.cid(11));
select pg_temp.as_user(13); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 1, 'b', pg_temp.cid(12));
select pg_temp.as_user(14); select public.next_round(pg_temp.slot(pg_temp.st(1), 1));
select pg_temp.as_user(11); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 2, 'b', pg_temp.cid(13));
select pg_temp.as_user(12); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 2, 'b', pg_temp.cid(14));
select pg_temp.as_user(13); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 2, 'a', pg_temp.cid(15));
select pg_temp.as_owner();
select is((select status from public.battles where id = pg_temp.slot(pg_temp.st(1), 1)), 'live', 'BAT-3: one round each leaves the battle open');
select pg_temp.as_user(14);
select is(public.next_round(pg_temp.slot(pg_temp.st(1), 1)), 3, 'BAT-3: an extension round follows');
select pg_temp.as_user(11); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 3, 'a', pg_temp.cid(16));
select pg_temp.as_user(12); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 3, 'tie', pg_temp.cid(17));
select pg_temp.as_user(13); select public.submit_vote(pg_temp.slot(pg_temp.st(1), 1), 3, 'a', pg_temp.cid(18));
select pg_temp.as_owner();
select is((select winner from public.battles where id = pg_temp.slot(pg_temp.st(1), 1)), pg_temp.en(2), 'BAT-3: the extension round decides it');
select is((select entry_b from public.battles where id = pg_temp.slot(pg_temp.st(1), 2)), pg_temp.en(2), 'BAT-3: the second winner takes the other side of the final');

-- ---- Closing early, and picking a winner by hand (BAT-3) -------------------------------------
select pg_temp.as_user(2);
select lives_ok($$select public.seed_bracket(pg_temp.st(2), array[pg_temp.en(1), pg_temp.en(2), pg_temp.en(3), pg_temp.en(4)])$$, 'BAT-2: a second bracket seeds the same entries');
select pg_temp.as_user(14);
select lives_ok($$select public.start_battle(pg_temp.slot(pg_temp.st(2), 1))$$, 'LIVE-1: the host starts a battle in the second bracket');
select pg_temp.as_user(11); select public.submit_vote(pg_temp.slot(pg_temp.st(2), 1), 1, 'a', pg_temp.cid(20));
select pg_temp.as_user(12); select public.submit_vote(pg_temp.slot(pg_temp.st(2), 1), 1, 'a', pg_temp.cid(21));
select pg_temp.as_user(11);
select throws_ok($$select public.close_round(pg_temp.slot(pg_temp.st(2), 1))$$,
  '42501', 'Only the organizer team or host can run the show.', 'LIVE-1: a judge cannot close the round');
select pg_temp.as_user(14);
select lives_ok($$select public.close_round(pg_temp.slot(pg_temp.st(2), 1))$$, 'LIVE-1: the host closes the round with two of three votes in');
select pg_temp.as_owner();
select is((select result from public.battle_rounds where battle_id = pg_temp.slot(pg_temp.st(2), 1) and round = 1), 'a', 'BAT-3: the early close counts the votes that are in');
select pg_temp.as_user(13);
select is(public.submit_vote(pg_temp.slot(pg_temp.st(2), 1), 1, 'b', pg_temp.cid(22)) ->> 'status', 'late', 'JDG-3: the third judge is too late after an early close');
select throws_ok($$select public.decide_battle(pg_temp.slot(pg_temp.st(2), 1), pg_temp.en(3))$$,
  '42501', 'Only the organizer team or host can run the show.', 'BAT-3: a judge cannot pick the winner');
select pg_temp.as_user(14);
select throws_ok($$select public.decide_battle(pg_temp.slot(pg_temp.st(2), 0), pg_temp.en(2))$$,
  'P0001', 'Pick one of the two entries in this battle.', 'BAT-3: the winner must be one of the two entries');
select lives_ok($$select public.decide_battle(pg_temp.slot(pg_temp.st(2), 1), pg_temp.en(3))$$, 'BAT-3: the host picks the winner by hand');
select throws_ok($$select public.decide_battle(pg_temp.slot(pg_temp.st(2), 1), pg_temp.en(3))$$,
  'P0001', 'This battle already has a winner.', 'BAT-3: a decided battle cannot be decided again');
select pg_temp.as_owner();
select is((select entry_b from public.battles where id = pg_temp.slot(pg_temp.st(2), 2)), pg_temp.en(3), 'BAT-3: the hand-picked winner advances');

-- ---- No-show and walkover (BAT-5) ------------------------------------------------------------
select pg_temp.as_user(11);
select throws_ok($$select public.mark_no_show(pg_temp.en(1))$$,
  '42501', 'Only the organizer team or host can do this.', 'BAT-5: a judge cannot mark a no-show');
select pg_temp.as_user(14);
select throws_ok($$select public.mark_no_show(pg_temp.en(5))$$,
  'P0001', 'Only an approved entry can be marked as a no-show.', 'BAT-5: an entry that never paid is not a no-show');
select lives_ok($$select public.mark_no_show(pg_temp.en(1))$$, 'BAT-5: the host marks the finalist as a no-show');
select pg_temp.as_owner();
select ok((select status = 'decided' and walkover and winner = pg_temp.en(2) from public.battles where id = pg_temp.slot(pg_temp.st(1), 2)),
  'BAT-5: the opponent wins the final by walkover');
select is((select status from public.stages where id = pg_temp.st(1)), 'done', 'BAT-5: the finished bracket is marked done');
select ok((select status = 'decided' and walkover and winner = pg_temp.en(4) from public.battles where id = pg_temp.slot(pg_temp.st(2), 0)),
  'BAT-5: the no-show also gives a walkover in the other bracket');
select is((select entry_a from public.battles where id = pg_temp.slot(pg_temp.st(2), 2)), pg_temp.en(4), 'BAT-5: the walkover winner advances');

-- ---- Live state (LIVE-1, LIVE-2) -------------------------------------------------------------
select pg_temp.as_user(11);
select throws_ok($$select public.set_live_state('cccccccc-0000-4000-8000-000000000001', '{"screen":"results"}')$$,
  '42501', 'Only the organizer team or host can run the show.', 'LIVE-1: a judge cannot change what the screens show');
select pg_temp.as_anon();
select throws_ok($$select public.set_live_state('cccccccc-0000-4000-8000-000000000001', '{"screen":"results"}')$$,
  '42501', 'permission denied for function set_live_state', 'LIVE-1: anonymous visitors cannot call set_live_state');
select pg_temp.as_user(14);
select throws_ok($$select public.set_live_state('cccccccc-0000-4000-8000-000000000001', '{"colour":"red"}')$$,
  'P0001', 'We do not know the field colour.', 'LIVE-1: an unknown field is refused');
select throws_ok($$select public.set_live_state('cccccccc-0000-4000-8000-000000000001', jsonb_build_object('battle_id', gen_random_uuid()))$$,
  'P0001', 'That battle is not in this event.', 'LIVE-1: a battle from another event is refused');
select throws_ok($$select public.set_live_state('cccccccc-0000-4000-8000-000000000001', '{"screen":"disco"}')$$,
  '23514', null, 'LIVE-1: a screen that does not exist is refused');
select lives_ok($$select public.set_live_state('cccccccc-0000-4000-8000-000000000001', '{"screen":"results","battle_id":null}')$$,
  'LIVE-1: the host sets the screen');
select pg_temp.as_anon();
select is((select screen from public.live_state where event_id = 'cccccccc-0000-4000-8000-000000000001'), 'results', 'LIVE-2: the battle screen reads it without logging in');
select ok((select battle_id is null from public.live_state where event_id = 'cccccccc-0000-4000-8000-000000000001'), 'LIVE-1: a field set to null is cleared');

select * from finish();
rollback;

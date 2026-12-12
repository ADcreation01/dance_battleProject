-- Row level security on the core tables: allowed role succeeds, other roles fail, anonymous fails.
begin;
-- Start from an empty catalogue: the development seed (supabase/seed.sql) is rolled back with the test.
delete from public.events;
delete from public.organizers;
select plan(27);

-- Fixtures, made as the database owner (who skips RLS). Users: admin, two organizers, two dancers,
-- a payment approver, gate staff, a judge and an outsider.
insert into auth.users (id, email, aud, role, instance_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'admin@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'org1@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'org2@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'd1@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'd2@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'approver@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'gate@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000008', 'judge@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000009', 'outsider@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000');

delete from public.user_roles where role = 'super_admin';
insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'super_admin'), ('aaaaaaaa-0000-4000-8000-000000000002', 'organizer'), ('aaaaaaaa-0000-4000-8000-000000000003', 'organizer');

insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'Stage Night', 'Bengaluru', '9845012345', '@stagenight', 'stagenight@okhdfcbank', 'approved'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000003', 'Buck Session', 'Pune', '9845012346', '@bucksession', 'buck@okaxis', 'approved');

insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status) values
  ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published'),
  ('cccccccc-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'Draft Jam', 'draft-jam', null, null, null, null, null, 'draft'),
  ('cccccccc-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000002', 'Krump Kingdom', 'krump-kingdom', 'p.jpg', 'Hall 2', 'Pune', now() + interval '60 days', now() + interval '61 days', 'published');

insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '1v1 Breaking', '1v1', 1, 30000, 2, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', 'Free workshop', 'workshop', 1, 0, 10, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000003', 'Krump 1v1', '1v1', 1, 20000, 10, now() + interval '50 days');

insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000006', 'approver', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000007', 'gate', 'active'),
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000008', 'judge', 'active');

insert into public.event_codes (event_id, join_code) values ('cccccccc-0000-4000-8000-000000000001', '482915');

reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is((select count(*)::int from public.events where id in ('cccccccc-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000002')), 1, 'anon sees the published event and not the draft');
select throws_ok($$select * from public.organizers$$, '42501', null, 'anon cannot read organizers (phone, UPI and bank are private)');
select is((select count(*)::int from public.public_organizers), 2, 'anon reads approved organizers through the public view');
select throws_ok($$select phone from public.public_organizers$$, '42703', null, 'the public view has no phone column');
select throws_ok($$select * from public.payments$$, '42501', null, 'anon cannot read payments');
select throws_ok($$select * from public.tickets$$, '42501', null, 'anon cannot read tickets');
select throws_ok($$select * from public.entries$$, '42501', null, 'anon cannot read entries');
select throws_ok($$select * from public.event_codes$$, '42501', null, 'anon cannot read event codes');
select throws_ok($$insert into public.leads (name, phone, city, event_type) values ('Ann', '9845012345', 'Pune', 'Battle')$$, '42501', null, 'anon cannot write leads directly');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","email":"d1@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$insert into public.payments (entry_id, amount_paise, utr, proof_path) values (gen_random_uuid(), 100, '123456789012', 'x')$$, '42501', null, 'a dancer cannot write payments directly');
select throws_ok($$insert into public.tickets (entry_id, token_hash) values (gen_random_uuid(), repeat('a', 64))$$, '42501', null, 'a dancer cannot write tickets directly');
select throws_ok($$insert into public.votes (battle_id, round, judge_id, choice, client_id) values (gen_random_uuid(), 1, gen_random_uuid(), 'a', gen_random_uuid())$$, '42501', null, 'a dancer cannot write votes directly');
select throws_ok($$insert into public.user_roles (user_id, role) values (auth.uid(), 'super_admin')$$, '42501', null, 'a dancer cannot give themselves a role');
select throws_ok($$update public.profiles set hidden = true where id = auth.uid()$$, '42501', null, 'a dancer cannot change the hidden flag on their profile');
select lives_ok($$update public.profiles set name = 'Kid Flux' where id = auth.uid()$$, 'a dancer can edit their own profile');
select is((select count(*)::int from public.event_codes), 0, 'a dancer reads no event codes');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","email":"org1@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.organizers), 1, 'an organizer reads only their own organizer row');
select is((select count(*)::int from public.event_codes), 1, 'the organizer reads the code of their own event');
select lives_ok($$update public.events set title = 'Winter Clash 2026' where id = 'cccccccc-0000-4000-8000-000000000001'$$, 'the organizer can edit their own event');
select throws_ok($$update public.events set status = 'published' where id = 'cccccccc-0000-4000-8000-000000000002'$$, '23514', 'Add a poster, date and venue before publishing.', 'a draft without a poster cannot be published');
select throws_ok($$update public.events set status = 'done' where id = 'cccccccc-0000-4000-8000-000000000001'$$, '23514', null, 'an event cannot skip from published to done');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","email":"org2@example.com","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$update public.events set title = 'Hijacked' where id = 'cccccccc-0000-4000-8000-000000000001'$$, 'another organizer update runs but changes nothing');
select throws_ok($$insert into public.event_staff (event_id, user_id, role) values ('cccccccc-0000-4000-8000-000000000001', auth.uid(), 'approver')$$, '42501', null, 'another organizer cannot add staff to this event');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000009","email":"outsider@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$insert into public.event_staff (event_id, user_id, role) values ('cccccccc-0000-4000-8000-000000000001', auth.uid(), 'approver')$$, '42501', null, 'an outsider cannot make themselves staff');
reset role;

select is((select title from public.events where id = 'cccccccc-0000-4000-8000-000000000001'), 'Winter Clash 2026', 'the event title is only what its own organizer set');
update public.profiles set hidden = true where id = 'aaaaaaaa-0000-4000-8000-000000000005';
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000005'), 0, 'a hidden profile is not public');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000004'), 1, 'a normal profile is public');

reset role;
select * from finish();
rollback;

-- Organizer approval, hiding, verification, leads, event code and invites (ADM-1..5, EVT-4, JDG-1, PUB-4).
begin;
-- Start from an empty catalogue: the development seed (supabase/seed.sql) is rolled back with the test.
delete from public.events;
delete from public.organizers;
select plan(34);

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
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","email":"d1@example.com","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$insert into public.organizers (owner_id, name, city, phone, social, upi_id) values (auth.uid(), 'Floor Theory', 'Delhi', '9845012399', '@floortheory', 'floor@oksbi')$$, 'a dancer applies to become an organizer');
select throws_ok($$insert into public.organizers (owner_id, name, city, phone, social, upi_id) values (auth.uid(), 'Bad', 'Delhi', '12345', '@bad', 'bad@oksbi')$$, '23514', null, 'a bad phone number is rejected');
select throws_ok($$update public.organizers set status = 'approved' where owner_id = auth.uid()$$, '42501', null, 'an applicant cannot approve themselves');
select lives_ok($$select public.become_artist('9845012398')$$, 'a dancer turns on an artist profile');
select throws_ok($$select public.admin_set_artist_verified(auth.uid(), true)$$, '42501', null, 'only the super admin can verify an artist');
select throws_ok($$select public.platform_counts()$$, '42501', null, 'only the super admin can read platform counts');
reset role;
select set_config('test.org', (select id::text from public.organizers where owner_id = 'aaaaaaaa-0000-4000-8000-000000000004'), true);
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000009","email":"outsider@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.admin_decide_organizer(current_setting('test.org')::uuid, 'approved')$$, '42501', null, 'an outsider cannot decide an application');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","email":"admin@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.admin_decide_organizer(current_setting('test.org')::uuid, 'rejected', '')$$, 'P0001', 'Give a reason of up to 140 characters. The organizer will see it.', 'a rejection needs a reason');
select lives_ok($$select public.admin_decide_organizer(current_setting('test.org')::uuid, 'approved')$$, 'the super admin approves an organizer');
select is((select count(*)::int from public.user_roles where user_id = 'aaaaaaaa-0000-4000-8000-000000000004' and role = 'organizer'), 1, 'approval gives the organizer role');
select lives_ok($$select public.admin_decide_organizer(current_setting('test.org')::uuid, 'suspended', 'Complaints from dancers')$$, 'the super admin suspends an organizer');
select is((select count(*)::int from public.user_roles where user_id = 'aaaaaaaa-0000-4000-8000-000000000004' and role = 'organizer'), 0, 'suspending takes the role away');
select lives_ok($$select public.admin_set_artist_verified('aaaaaaaa-0000-4000-8000-000000000004', true)$$, 'the super admin verifies an artist');
select is((public.platform_counts())->>'events', '2', 'the super admin reads platform counts');
select throws_ok($$select public.admin_set_hidden('event', 'cccccccc-0000-4000-8000-000000000001', true, '')$$, 'P0001', 'Give a reason of up to 140 characters.', 'hiding needs a reason');
select lives_ok($$select public.admin_set_hidden('event', 'cccccccc-0000-4000-8000-000000000001', true, 'Reported as a scam')$$, 'the super admin hides an event with a reason');
select is((select count(*)::int from public.audit_log where action = 'hide' and event_id = 'cccccccc-0000-4000-8000-000000000001'), 1, 'hiding is written to the audit log');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is((select count(*)::int from public.events where id = 'cccccccc-0000-4000-8000-000000000001'), 0, 'a hidden event is gone from public pages');
select is((select count(*)::int from public.categories where event_id = 'cccccccc-0000-4000-8000-000000000001'), 0, 'its categories are hidden too');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","email":"d1@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select verified from public.user_roles where user_id = auth.uid() and role = 'artist'), true, 'the artist sees their gold ring');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select lives_ok($$select public.submit_lead('Rhea Menon', '9845012111', 'Kochi', 'Kochi Groove', 'Battle', null, 'Need brackets', '')$$, 'anyone can send the Talk to us form');
select lives_ok($$select public.submit_lead('Bot', '9845012112', 'Kochi', '', 'Battle', null, 'spam', 'http://spam.example')$$, 'a filled honeypot is dropped quietly');
select lives_ok($$select public.submit_lead('Rhea Menon', '9845012111', 'Kochi', '', 'Battle', null, 'again', '')$$, 'a second request is fine');
select lives_ok($$select public.submit_lead('Rhea Menon', '9845012111', 'Kochi', '', 'Battle', null, 'third', '')$$, 'a third request is fine');
select throws_ok($$select public.submit_lead('Rhea Menon', '9845012111', 'Kochi', '', 'Battle', null, 'fourth', '')$$, '54000', 'We already have your request. We will call you soon.', 'a fourth request in an hour is stopped');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","email":"d2@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.leads), 0, 'a dancer cannot read leads');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","email":"admin@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.leads), 3, 'the super admin sees the leads, without the honeypot one');
reset role;
insert into public.event_codes (event_id, join_code) values ('cccccccc-0000-4000-8000-000000000003', '111111');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","email":"d2@example.com","role":"authenticated"}', true);
set local role authenticated;

select is(public.join_event_as_judge('999999'), null::uuid, 'a wrong code joins nothing');
select is(public.join_event_as_judge('111111'), 'cccccccc-0000-4000-8000-000000000003'::uuid, 'the right code joins the event as a judge');
select is((select role from public.event_staff where user_id = auth.uid() and event_id = 'cccccccc-0000-4000-8000-000000000003'), 'judge', 'the new judge sees their own staff row');
select lives_ok($$select public.join_event_as_judge('000000') from generate_series(1, 8)$$, 'wrong tries are allowed up to a limit');
select throws_ok($$select public.join_event_as_judge('000000')$$, '54000', 'Too many tries. Wait a few minutes and try again.', 'too many tries are stopped');
reset role;
insert into public.event_staff (event_id, invited_email, role) values ('cccccccc-0000-4000-8000-000000000001', 'outsider@example.com', 'host');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000009","email":"outsider@example.com","role":"authenticated"}', true);
set local role authenticated;

select is(public.claim_invites(), 1, 'logging in claims an invite sent to the same email');
select is((select role from public.event_staff where user_id = auth.uid() and event_id = 'cccccccc-0000-4000-8000-000000000001'), 'host', 'the invite is now theirs');

reset role;
select * from finish();
rollback;

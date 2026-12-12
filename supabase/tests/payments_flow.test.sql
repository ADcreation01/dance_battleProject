-- Registration, payment approval, tickets and the gate (REG-1, PAY-1, PAY-2, TIX-1, TIX-2).
begin;
-- Start from an empty catalogue: the development seed (supabase/seed.sql) is rolled back with the test.
delete from public.events;
delete from public.organizers;
select plan(41);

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

-- REG-1: dancers register only with a filled artist profile (artist role, name, handle, city, style, bio).
insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-0000-4000-8000-000000000004', 'artist'), ('aaaaaaaa-0000-4000-8000-000000000005', 'artist'), ('aaaaaaaa-0000-4000-8000-000000000009', 'artist');
update public.profiles set handle = 'dancer' || right(id::text, 2), city = 'Pune', bio = 'I dance.', styles = '{breaking}'
where id in ('aaaaaaaa-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-000000000009');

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

select lives_ok($$select set_config('test.entry1', public.register_entry('dddddddd-0000-4000-8000-000000000001')::text, true)$$, 'a dancer registers for a category');
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000001')$$, 'P0001', 'You are already registered in this category.', 'the same dancer cannot register twice');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","email":"d2@example.com","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$select set_config('test.entry2', public.register_entry('dddddddd-0000-4000-8000-000000000001')::text, true)$$, 'a second dancer takes the last seat');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000009","email":"outsider@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000001')$$, 'P0001', 'This category is full.', 'a full category rejects the next dancer');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","email":"d1@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.submit_payment(current_setting('test.entry1')::uuid, '12345', current_setting('test.entry1') || '/a.jpg')$$, 'P0001', 'Enter the 12-digit UTR from your UPI app.', 'a short UTR is rejected');
select throws_ok($$select public.submit_payment(current_setting('test.entry1')::uuid, '402700015533', 'elsewhere/a.jpg')$$, 'P0001', 'Upload the payment screenshot again.', 'a screenshot outside the entry folder is rejected');
select lives_ok($$select set_config('test.pay1', public.submit_payment(current_setting('test.entry1')::uuid, '402700015533', current_setting('test.entry1') || '/a.jpg')::text, true)$$, 'the owner submits a payment with a UTR and screenshot');
select is((select status from public.entries where id = current_setting('test.entry1')::uuid), 'pending_review', 'the entry now waits for review');
select throws_ok($$select public.approve_payment(current_setting('test.pay1')::uuid, gen_random_uuid(), repeat('a', 64))$$, '42501', null, 'the owner cannot approve their own payment');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","email":"d2@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.submit_payment(current_setting('test.entry1')::uuid, '402700015544', current_setting('test.entry1') || '/b.jpg')$$, 'P0002', 'We could not find your entry.', 'someone else cannot pay for this entry');
select is((select count(*)::int from public.payments), 0, 'a dancer cannot read another dancer payment');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000009","email":"outsider@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.approve_payment(current_setting('test.pay1')::uuid, gen_random_uuid(), repeat('a', 64))$$, '42501', null, 'an outsider cannot approve');
select throws_ok($$select public.check_in('cccccccc-0000-4000-8000-000000000001', repeat('a', 64))$$, '42501', null, 'an outsider cannot check people in');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000006","email":"approver@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.payments), 1, 'the approver sees the payment queue');
select throws_ok($$select public.approve_payment(current_setting('test.pay1')::uuid, gen_random_uuid(), 'not-a-hash')$$, 'P0001', 'The ticket code is not valid. Try again.', 'a malformed ticket hash is rejected');
select lives_ok($$select set_config('test.ticket1', public.approve_payment(current_setting('test.pay1')::uuid, 'eeeeeeee-0000-4000-8000-000000000001', encode(sha256('token-one'::bytea), 'hex'))::text, true)$$, 'the approver approves and a ticket is issued');
select is(public.approve_payment(current_setting('test.pay1')::uuid, 'eeeeeeee-0000-4000-8000-000000000002', encode(sha256('token-two'::bytea), 'hex')), 'eeeeeeee-0000-4000-8000-000000000001'::uuid, 'approving twice returns the same ticket');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","email":"d1@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select status from public.entries where id = current_setting('test.entry1')::uuid), 'approved', 'the entry is approved');
select is((select count(*)::int from public.tickets), 1, 'the owner sees their ticket');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","email":"d2@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.tickets), 0, 'another dancer sees no tickets');
reset role;
select set_config('test.entryno1', (select entry_no::text from public.entries where id = current_setting('test.entry1')::uuid), true);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000007","email":"gate@example.com","role":"authenticated"}', true);
set local role authenticated;

select is(public.check_in('cccccccc-0000-4000-8000-000000000001', encode(sha256('token-one'::bytea), 'hex'))->>'result', 'valid', 'the gate checks a good ticket in');
select is(public.check_in('cccccccc-0000-4000-8000-000000000001', encode(sha256('token-one'::bytea), 'hex'))->>'result', 'already', 'a second scan says already used');
select is(public.check_in('cccccccc-0000-4000-8000-000000000001', encode(sha256('nobody'::bytea), 'hex'))->>'result', 'invalid', 'an unknown code is invalid');
select is((select count(*)::int from public.gate_list('cccccccc-0000-4000-8000-000000000001')), 1, 'the gate downloads the ticket list for the offline check');
select is((select entry_no from public.gate_list('cccccccc-0000-4000-8000-000000000001') limit 1)::text, current_setting('test.entryno1'), 'TIX-2: the gate list carries the entry number printed under the QR');
select lives_ok($$select public.undo_check_in('cccccccc-0000-4000-8000-000000000001', encode(sha256('token-one'::bytea), 'hex'))$$, 'the gate can undo a check-in');
select is(public.check_in('cccccccc-0000-4000-8000-000000000001', encode(sha256('token-one'::bytea), 'hex'))->>'result', 'valid', 'after the undo the ticket checks in again');
select is((public.sync_check_ins('cccccccc-0000-4000-8000-000000000001', jsonb_build_array(jsonb_build_object('token_hash', encode(sha256('token-one'::bytea), 'hex'), 'scanned_at', (now() - interval '1 hour')::text))))->>'applied', '1', 'an earlier offline scan wins over a later one');
select throws_ok($$select public.check_in('cccccccc-0000-4000-8000-000000000003', repeat('a', 64))$$, '42501', null, 'gate staff of one event cannot scan for another');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000006","email":"approver@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.undo_payment_decision(current_setting('test.pay1')::uuid)$$, 'P0001', 'The ticket was already scanned.', 'an approval cannot be undone after the ticket was scanned');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","email":"d2@example.com","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$select set_config('test.pay2', public.submit_payment(current_setting('test.entry2')::uuid, '402700099999', current_setting('test.entry2') || '/c.jpg')::text, true)$$, 'the second dancer pays');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000006","email":"approver@example.com","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.reject_payment(current_setting('test.pay2')::uuid, '   ')$$, 'P0001', 'Give a reason of up to 140 characters. The dancer will see it.', 'a rejection needs a reason');
select lives_ok($$select public.reject_payment(current_setting('test.pay2')::uuid, 'Amount mismatch')$$, 'the approver rejects with a reason');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","email":"d2@example.com","role":"authenticated"}', true);
set local role authenticated;

select is((select status from public.entries where id = current_setting('test.entry2')::uuid), 'pending_payment', 'a rejected payment sends the entry back to the dancer');
select is((select reject_reason from public.payments where id = current_setting('test.pay2')::uuid), 'Amount mismatch', 'the dancer can read why it was rejected');
select lives_ok($$select public.submit_payment(current_setting('test.entry2')::uuid, '402700099998', current_setting('test.entry2') || '/d.jpg')$$, 'the dancer uploads again');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","email":"d1@example.com","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$select set_config('test.entry3', public.register_entry('dddddddd-0000-4000-8000-000000000002')::text, true)$$, 'a dancer registers for a free category');
select throws_ok($$select public.submit_payment(current_setting('test.entry3')::uuid, '402700011111', current_setting('test.entry3') || '/e.jpg')$$, 'P0001', 'This category is free. No payment is needed.', 'a free category takes no payment');
select lives_ok($$select public.issue_free_ticket(current_setting('test.entry3')::uuid, 'eeeeeeee-0000-4000-8000-000000000003', encode(sha256('token-three'::bytea), 'hex'))$$, 'a free category issues the ticket at once');
select is((select status from public.entries where id = current_setting('test.entry3')::uuid), 'approved', 'the free entry is approved');
reset role;

select is((select count(*)::int from public.audit_log where table_name = 'payments' and event_id = 'cccccccc-0000-4000-8000-000000000001'), 5, 'every payment change is in the audit log of the event');

reset role;
select * from finish();
rollback;

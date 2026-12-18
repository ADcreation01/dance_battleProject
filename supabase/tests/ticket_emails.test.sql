-- The ticket email queue (PAY-2, TIX-1): a new ticket queues one mail, taking the ticket back removes
-- it, only the server's service role can claim and finish mails, nobody else can see the queue.
-- Cast: dancer 4 (approved entry, ticket 1), dancer 5 (crew captain, crew entry, ticket 2), org 2,
-- user 9 has no part in the event.
begin;
delete from public.events;
delete from public.organizers;
select plan(20);

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'user' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[2, 4, 5, 9]) as n;
update public.profiles set name = 'Dancer Four' where id = 'aaaaaaaa-0000-4000-8000-000000000004';
update public.profiles set name = 'Captain Five' where id = 'aaaaaaaa-0000-4000-8000-000000000005';
insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000002', 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status)
values ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at, judging)
values ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '1v1 Open', '1v1', 1, 0, 20, now() + interval '20 days', '{}');
insert into public.crews (id, name, slug, captain_id)
values ('99999999-0000-4000-8000-000000000001', 'Night Owls', 'night-owls', 'aaaaaaaa-0000-4000-8000-000000000005');
insert into public.entries (id, category_id, user_id, crew_id, status) values
  ('ffffffff-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000004', null, 'approved'),
  ('ffffffff-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000001', null, '99999999-0000-4000-8000-000000000001', 'approved');

-- A new ticket queues exactly one mail, due in 45 seconds.
insert into public.tickets (id, entry_id, token_hash) values
  ('11111111-0000-4000-8000-000000000001', 'ffffffff-0000-4000-8000-000000000001', repeat('a', 64)),
  ('11111111-0000-4000-8000-000000000002', 'ffffffff-0000-4000-8000-000000000002', repeat('b', 64));
select is((select count(*)::int from public.ticket_emails), 2, 'PAY-2: each new ticket queues one mail');
select ok(
  (select min(send_after) > now() + interval '40 seconds' and max(send_after) <= now() + interval '46 seconds' from public.ticket_emails),
  'PAY-2: the mail is due after the 30 second undo window');

-- Taking a ticket back (undo) takes its mail with it.
insert into public.entries (id, category_id, user_id, status)
values ('ffffffff-0000-4000-8000-000000000003', 'dddddddd-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000009', 'approved');
insert into public.tickets (id, entry_id, token_hash)
values ('11111111-0000-4000-8000-000000000003', 'ffffffff-0000-4000-8000-000000000003', repeat('c', 64));
select is((select count(*)::int from public.ticket_emails), 3, 'PAY-2: a third ticket is queued');
delete from public.tickets where id = '11111111-0000-4000-8000-000000000003';
select is((select count(*)::int from public.ticket_emails), 2, 'PAY-2: deleting the ticket (undo) removes its queued mail');

-- Nothing is due yet.
reset role;
set local role service_role;
select is(public.claim_ticket_emails(10), '[]'::jsonb, 'PAY-2: nothing is claimed before the mail is due');

-- Make both due (as time passing would).
reset role;
update public.ticket_emails set send_after = now() - interval '1 second';

set local role service_role;
create temp table claimed on commit drop as select public.claim_ticket_emails(10) as j;
grant all on claimed to public;
select is(jsonb_array_length((select j from claimed)), 2, 'PAY-2: the server claims both due mails');
select is(
  (select e->>'to_email' from claimed, jsonb_array_elements(j) e where e->>'ticket_id' = '11111111-0000-4000-8000-000000000001'),
  'user4@example.com', 'PAY-2: a solo entry is mailed to the dancer');
select is(
  (select e->>'to_email' from claimed, jsonb_array_elements(j) e where e->>'ticket_id' = '11111111-0000-4000-8000-000000000002'),
  'user5@example.com', 'PAY-2: a crew entry is mailed to the captain');
select is(
  (select e->>'name' || ' / ' || (e->>'event_title') || ' / ' || (e->>'category') from claimed, jsonb_array_elements(j) e where e->>'ticket_id' = '11111111-0000-4000-8000-000000000001'),
  'Dancer Four / Winter Clash / 1v1 Open', 'PAY-2: the mail carries the name, event and category');
select is(
  (select e->>'name' from claimed, jsonb_array_elements(j) e where e->>'ticket_id' = '11111111-0000-4000-8000-000000000002'),
  'Captain Five', 'PAY-2: a crew mail is addressed to the captain by name');

-- A second sender running at once gets nothing: the rows are leased.
select is(public.claim_ticket_emails(10), '[]'::jsonb, 'PAY-2: a mail that is being sent is not handed out twice');

-- Success marks it sent; a failure schedules a later try.
select lives_ok(
  format($$select public.finish_ticket_email(%L)$$, (select e->>'id' from claimed, jsonb_array_elements(j) e where e->>'ticket_id' = '11111111-0000-4000-8000-000000000001')),
  'PAY-2: the server reports a mail as sent');
select lives_ok(
  format($$select public.finish_ticket_email(%L, 'Brevo said no')$$, (select e->>'id' from claimed, jsonb_array_elements(j) e where e->>'ticket_id' = '11111111-0000-4000-8000-000000000002')),
  'PAY-2: the server reports a failure');
reset role;
select ok(
  (select sent_at is not null from public.ticket_emails where ticket_id = '11111111-0000-4000-8000-000000000001'),
  'PAY-2: the sent mail has a sent time');
select ok(
  (select sent_at is null and last_error = 'Brevo said no' and send_after > now() from public.ticket_emails where ticket_id = '11111111-0000-4000-8000-000000000002'),
  'PAY-2: the failed mail keeps the reason and waits before the next try');

-- Nobody else can use it: dancer, organizer, anonymous.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.claim_ticket_emails(10)$$, '42501', 'permission denied for function claim_ticket_emails', 'PAY-2: a signed-in dancer cannot claim mails');
select throws_ok($$select * from public.ticket_emails$$, '42501', 'permission denied for table ticket_emails', 'PAY-2: a signed-in dancer cannot read the queue');

reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.finish_ticket_email(gen_random_uuid())$$, '42501', 'permission denied for function finish_ticket_email', 'PAY-2: the organizer cannot report mails as sent');

reset role;
set local role anon;
select throws_ok($$select public.claim_ticket_emails(10)$$, '42501', 'permission denied for function claim_ticket_emails', 'PAY-2: anonymous visitors cannot claim mails');
select throws_ok($$select * from public.ticket_emails$$, '42501', 'permission denied for table ticket_emails', 'PAY-2: anonymous visitors cannot read the queue');

select * from finish();
rollback;

-- The ticket wallet (TIX-1): only the entry's own dancer gets the ticket id the QR is made from.
begin;
-- Start from an empty catalogue: the development seed (supabase/seed.sql) is rolled back with the test.
delete from public.events;
delete from public.organizers;
select plan(7);

insert into auth.users (id, email, aud, role, instance_id) values
  ('aaaaaaaa-0000-4000-8000-000000000002', 'org@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'd1@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'd2@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'gate@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000');
insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000002', 'organizer');
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002', 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status)
values ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at)
values ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '1v1', '1v1', 1, 30000, 20, now() + interval '20 days');
insert into public.event_staff (event_id, user_id, role, status)
values ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000007', 'gate', 'active');
insert into public.entries (id, category_id, user_id, status) values
  ('ffffffff-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000004', 'approved'),
  ('ffffffff-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000005', 'pending_review');
insert into public.tickets (id, entry_id, token_hash)
values ('11111111-0000-4000-8000-000000000001', 'ffffffff-0000-4000-8000-000000000001', repeat('a', 64));

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is(public.my_ticket('ffffffff-0000-4000-8000-000000000001'), '11111111-0000-4000-8000-000000000001'::uuid, 'TIX-1: the dancer gets their own ticket id');

reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000005","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.my_ticket('ffffffff-0000-4000-8000-000000000001')$$, 'P0002', 'We could not find your ticket.', 'TIX-1: another dancer cannot get it');
select throws_ok($$select public.my_ticket('ffffffff-0000-4000-8000-000000000002')$$, 'P0002', 'Your ticket is not ready yet. It appears once your payment is approved.', 'TIX-1: an entry still in review has no ticket yet');

reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000007","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.my_ticket('ffffffff-0000-4000-8000-000000000001')$$, 'P0002', 'We could not find your ticket.', 'TIX-1: gate staff cannot make a dancer''s QR');

reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.my_ticket('ffffffff-0000-4000-8000-000000000001')$$, 'P0002', 'We could not find your ticket.', 'TIX-1: the organizer cannot make a dancer''s QR either');

reset role;
set local role anon;
select throws_ok($$select public.my_ticket('ffffffff-0000-4000-8000-000000000001')$$, '42501', 'permission denied for function my_ticket', 'TIX-1: anonymous visitors cannot call my_ticket');

reset role;
select throws_ok($$select public.my_ticket(gen_random_uuid())$$, 'P0002', 'We could not find your ticket.', 'TIX-1: an unknown entry is refused');

select * from finish();
rollback;

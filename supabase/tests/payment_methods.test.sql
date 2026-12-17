-- EVT-1, PAY-1: UPI ID, bank account or both. Cast: organizer (81), another organizer (82), a dancer (83).
begin;
select plan(12);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'pay-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[81, 82, 83]) as n;
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status) values
  ('bbbbbbbb-0000-4000-8000-000000000081', 'aaaaaaaa-0000-4000-8000-000000000081', 'Pay Org', 'Pune', '9845012381', '@pay', 'pay@okaxis', 'approved'),
  ('bbbbbbbb-0000-4000-8000-000000000082', 'aaaaaaaa-0000-4000-8000-000000000082', 'Other Org', 'Pune', '9845012382', '@other', 'other@okaxis', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, venue_lat, venue_lng, city, starts_at, ends_at, tickets_open_at, tickets_close_at, status) values
  ('cccccccc-0000-4000-8000-000000000081', 'bbbbbbbb-0000-4000-8000-000000000081', 'Pay Jam', 'pay-jam', 'p.jpg', 'Hall', 18.5, 73.8, 'Pune', now() + interval '30 days', now() + interval '30 days 6 hours', now(), now() + interval '30 days 2 hours', 'draft');
insert into public.categories (id, event_id, name, format, price_paise, capacity, closes_at)
values ('dddddddd-0000-4000-8000-000000000081', 'cccccccc-0000-4000-8000-000000000081', '1v1', '1v1', 30000, 8, now() + interval '20 days');

select pg_temp.as_user(81);
select throws_ok(
  $$update public.organizers set bank = '{"account_name": "Pay Org", "account_number": "123", "ifsc": "HDFC0001234"}' where id = 'bbbbbbbb-0000-4000-8000-000000000081'$$,
  '23514', null, 'PAY-1 an account number that is too short is refused');
select throws_ok(
  $$update public.organizers set bank = '{"account_name": "Pay Org", "account_number": "50200012345678", "ifsc": "hdfc123"}' where id = 'bbbbbbbb-0000-4000-8000-000000000081'$$,
  '23514', null, 'PAY-1 a wrong IFSC code is refused');
select throws_ok(
  $$update public.organizers set bank = '{"account_name": " ", "account_number": "50200012345678", "ifsc": "HDFC0001234"}' where id = 'bbbbbbbb-0000-4000-8000-000000000081'$$,
  '23514', null, 'PAY-1 a bank account needs the holder name');
select throws_ok(
  $$update public.organizers set upi_id = null where id = 'bbbbbbbb-0000-4000-8000-000000000081'$$,
  '23514', null, 'PAY-1 an organizer cannot remove the only payment method');
select lives_ok(
  $$update public.organizers set bank = '{"account_name": "Pay Org", "account_number": "50200012345678", "ifsc": "HDFC0001234", "bank": "HDFC Bank"}' where id = 'bbbbbbbb-0000-4000-8000-000000000081'$$,
  'PAY-1 the organizer adds a bank account');
select lives_ok(
  $$update public.organizers set upi_id = null where id = 'bbbbbbbb-0000-4000-8000-000000000081'$$,
  'PAY-1 with a bank account set, the UPI ID can go');
select lives_ok(
  $$update public.events set status = 'published' where id = 'cccccccc-0000-4000-8000-000000000081'$$,
  'EVT-1 an event publishes with a bank account and no UPI ID');

select pg_temp.as_user(83);
select is(
  (select public.payment_details('dddddddd-0000-4000-8000-000000000081') -> 'bank' ->> 'ifsc'),
  'HDFC0001234', 'PAY-1 a logged-in dancer gets the bank details to pay');
select is(
  (select public.payment_details('dddddddd-0000-4000-8000-000000000081') -> 'amount_paise')::text,
  '30000', 'PAY-1 and the amount is the category price');
select is(
  (select count(*)::int from public.organizers where owner_id = 'aaaaaaaa-0000-4000-8000-000000000081'),
  0, 'PAY-1 a dancer cannot read the organizer table directly');

select pg_temp.as_user(82);
select lives_ok(
  $$update public.organizers set bank = null where id = 'bbbbbbbb-0000-4000-8000-000000000081'$$,
  'PAY-1 another organizer''s update is ignored without an error');

reset role;
select is(
  (select bank ->> 'account_number' from public.organizers where id = 'bbbbbbbb-0000-4000-8000-000000000081'),
  '50200012345678', 'PAY-1 and the bank account is unchanged');

select * from finish();
rollback;

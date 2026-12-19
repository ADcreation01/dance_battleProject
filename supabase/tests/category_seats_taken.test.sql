-- REG-1: public seat counts. Counts every held seat (audience included), frees cancelled, rejected and
-- no-show entries, shows only numbers, and skips drafts and hidden events.
begin;
select plan(7);

delete from public.events;
insert into auth.users (id, email, aud, role, instance_id)
select ('bbbbbbbb-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'seat-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[1, 2, 3, 4, 5]) as n;
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-1111-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Seat Crew', 'Pune', '9845012311', '@seatcrew', 'seat@oksbi', 'approved');
insert into public.events (id, organizer_id, title, slug, status, hidden, starts_at, ends_at)
values
  ('bbbbbbbb-2222-4000-8000-000000000001', 'bbbbbbbb-1111-4000-8000-000000000001', 'Public', 'seat-public', 'published', false, now() + interval '2 day', now() + interval '3 day'),
  ('bbbbbbbb-2222-4000-8000-000000000002', 'bbbbbbbb-1111-4000-8000-000000000001', 'Draft', 'seat-draft', 'draft', false, now() + interval '2 day', now() + interval '3 day'),
  ('bbbbbbbb-2222-4000-8000-000000000003', 'bbbbbbbb-1111-4000-8000-000000000001', 'Hidden', 'seat-hidden', 'published', true, now() + interval '2 day', now() + interval '3 day');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at)
values
  ('bbbbbbbb-3333-4000-8000-000000000001', 'bbbbbbbb-2222-4000-8000-000000000001', 'Battle', '1v1', 1, 20000, 8, now() + interval '1 day'),
  ('bbbbbbbb-3333-4000-8000-000000000002', 'bbbbbbbb-2222-4000-8000-000000000001', 'Audience', 'audience', 1, 15000, 50, now() + interval '1 day'),
  ('bbbbbbbb-3333-4000-8000-000000000003', 'bbbbbbbb-2222-4000-8000-000000000002', 'Draft cat', '1v1', 1, 20000, 8, now() + interval '1 day'),
  ('bbbbbbbb-3333-4000-8000-000000000004', 'bbbbbbbb-2222-4000-8000-000000000003', 'Hidden cat', '1v1', 1, 20000, 8, now() + interval '1 day');
-- Battle: approved, pending, no-show, rejected, cancelled (2 seats held). Audience: 2 approved (2 held).
insert into public.entries (category_id, user_id, status) values
  ('bbbbbbbb-3333-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'approved'),
  ('bbbbbbbb-3333-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'pending_payment'),
  ('bbbbbbbb-3333-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000003', 'no_show'),
  ('bbbbbbbb-3333-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000004', 'rejected'),
  ('bbbbbbbb-3333-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000005', 'cancelled'),
  ('bbbbbbbb-3333-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'approved'),
  ('bbbbbbbb-3333-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'approved');

set local role anon;
select is((select taken from public.category_seats_taken() where category_id = 'bbbbbbbb-3333-4000-8000-000000000001'), 2,
  'REG-1 anonymous: held seats counted, no-show, rejected and cancelled freed');
select is((select taken from public.category_seats_taken() where category_id = 'bbbbbbbb-3333-4000-8000-000000000002'), 2,
  'REG-1 anonymous: audience tickets are counted');
select is((select count(*)::int from public.category_seats_taken() where category_id = 'bbbbbbbb-3333-4000-8000-000000000003'), 0,
  'REG-1 a draft event is not listed');
select is((select count(*)::int from public.category_seats_taken() where category_id = 'bbbbbbbb-3333-4000-8000-000000000004'), 0,
  'REG-1 a hidden event is not listed');
select throws_ok($$select 1 from public.entries$$, '42501', null, 'REG-1 anonymous still cannot read entries themselves');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'bbbbbbbb-0000-4000-8000-000000000005', 'role', 'authenticated')::text, true);
select is((select taken from public.category_seats_taken() where category_id = 'bbbbbbbb-3333-4000-8000-000000000002'), 2,
  'REG-1 a logged-in stranger sees the same counts');
select is((select array(select jsonb_object_keys(to_jsonb(s)) from (select * from public.category_seats_taken() limit 1) s order by 1)),
  array['category_id', 'taken'], 'REG-1 the function returns numbers only');

select * from finish();
rollback;

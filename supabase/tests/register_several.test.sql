-- REG-1, PAY-1, PAY-2, TIX-1, TIX-2: several categories of one event, one payment, one ticket.
-- Cast: organizer 71, artists 72 and 73, a person with no artist profile 74, approver 75, gate 76.
begin;
delete from public.events;
delete from public.organizers;
select plan(30);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'rs-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[71, 72, 73, 74, 75, 76]) as n;

insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-0000-4000-8000-000000000071', 'organizer'),
  ('aaaaaaaa-0000-4000-8000-000000000072', 'artist'),
  ('aaaaaaaa-0000-4000-8000-000000000073', 'artist');
update public.profiles set handle = 'rs' || right(id::text, 2), city = 'Pune', bio = 'I dance.', styles = '{breaking}'
where id in ('aaaaaaaa-0000-4000-8000-000000000072', 'aaaaaaaa-0000-4000-8000-000000000073');

insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status) values
  ('bbbbbbbb-0000-4000-8000-000000000071', 'aaaaaaaa-0000-4000-8000-000000000071', 'Stage Night', 'Pune', '9845012371', '@stagenight', 'stagenight@okhdfcbank', 'approved');

insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status) values
  ('cccccccc-0000-4000-8000-000000000071', 'bbbbbbbb-0000-4000-8000-000000000071', 'Multi Jam', 'multi-jam', 'p.jpg', 'Hall', 'Pune', now() + interval '30 days', now() + interval '31 days', 'published'),
  ('cccccccc-0000-4000-8000-000000000072', 'bbbbbbbb-0000-4000-8000-000000000071', 'Other Jam', 'other-jam', 'p.jpg', 'Hall', 'Pune', now() + interval '30 days', now() + interval '31 days', 'published');

insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at) values
  ('dddddddd-0000-4000-8000-000000000071', 'cccccccc-0000-4000-8000-000000000071', 'Breaking 1v1', '1v1', 1, 30000, 10, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000072', 'cccccccc-0000-4000-8000-000000000071', 'Popping Solo', 'solo_stage', 1, 20000, 10, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000073', 'cccccccc-0000-4000-8000-000000000071', 'Crew 2v2', '2v2', 2, 10000, 10, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000074', 'cccccccc-0000-4000-8000-000000000071', 'Audience', 'audience', 1, 5000, 10, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000075', 'cccccccc-0000-4000-8000-000000000071', 'One seat only', '1v1', 1, 1000, 1, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000076', 'cccccccc-0000-4000-8000-000000000072', 'Other 1v1', '1v1', 1, 1000, 10, now() + interval '20 days');

insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000071', 'aaaaaaaa-0000-4000-8000-000000000075', 'approver', 'active'),
  ('cccccccc-0000-4000-8000-000000000071', 'aaaaaaaa-0000-4000-8000-000000000076', 'gate', 'active');

-- Someone already holds the only seat of "One seat only".
insert into public.entries (category_id, user_id, roster, status) values
  ('dddddddd-0000-4000-8000-000000000075', 'aaaaaaaa-0000-4000-8000-000000000073', array['aaaaaaaa-0000-4000-8000-000000000073']::uuid[], 'approved');

-- Artist 72 enters two categories at once.
select pg_temp.as_user(72);
select lives_ok($$select set_config('test.lead', public.register_entries(array['dddddddd-0000-4000-8000-000000000071', 'dddddddd-0000-4000-8000-000000000072']::uuid[])::text, true)$$,
  'REG-1 an artist enters two categories in one go');
select is((select count(*)::int from public.entries where user_id = 'aaaaaaaa-0000-4000-8000-000000000072'), 2, 'REG-1 each category is its own entry');
select is((select lead_entry_id from public.entries where id = current_setting('test.lead')::uuid), null, 'REG-1 the first entry leads');
select is((select count(*)::int from public.entries where lead_entry_id = current_setting('test.lead')::uuid), 1, 'REG-1 the second entry follows the lead');
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000071']::uuid[])$$, 'P0001', 'You are already registered in this category.', 'REG-1 a category cannot be entered twice');

-- Rules about what may be mixed, tried by artist 73.
select pg_temp.as_user(73);
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000071', 'dddddddd-0000-4000-8000-000000000076']::uuid[])$$, 'P0001', 'Pick categories from one event.', 'REG-1 all categories must be from one event');
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000071', 'dddddddd-0000-4000-8000-000000000073']::uuid[])$$, 'P0001', 'Register crew categories and audience tickets one at a time.', 'REG-1 crew categories are not mixed in');
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000071', 'dddddddd-0000-4000-8000-000000000074']::uuid[])$$, 'P0001', 'Register crew categories and audience tickets one at a time.', 'REG-1 the audience ticket is not mixed in');
select throws_ok($$select public.register_entries('{}'::uuid[])$$, 'P0001', 'Pick at least one category.', 'REG-1 at least one category is needed');
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000072', 'dddddddd-0000-4000-8000-000000000075']::uuid[])$$, 'P0001', 'This category is full.', 'REG-1 a full category stops the whole registration');
select is((select count(*)::int from public.entries where user_id = 'aaaaaaaa-0000-4000-8000-000000000073' and category_id = 'dddddddd-0000-4000-8000-000000000072'), 0, 'REG-1 nothing is saved when one category fails');

-- A person with no artist profile cannot enter, and anonymous cannot call it.
select pg_temp.as_user(74);
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000071']::uuid[])$$, 'P0001', 'Complete your artist profile before you register.', 'REG-1 a person without an artist profile cannot register');
reset role;
set local role anon;
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000071']::uuid[])$$, '42501', null, 'REG-1 anonymous cannot register');

-- Artist 72 pays once for both categories.
select pg_temp.as_user(72);
select lives_ok($$select set_config('test.pay', public.submit_payment(current_setting('test.lead')::uuid, '402700015533', current_setting('test.lead') || '/a.jpg')::text, true)$$, 'PAY-1 one payment is sent');
select is((select amount_paise from public.payments where id = current_setting('test.pay')::uuid), 50000, 'PAY-1 the payment covers both categories');
select is((select count(*)::int from public.entries where user_id = 'aaaaaaaa-0000-4000-8000-000000000072' and status = 'pending_review'), 2, 'PAY-1 both entries move to review together');
select throws_ok($$select public.cancel_entry((select id from public.entries where lead_entry_id = current_setting('test.lead')::uuid))$$, 'P0001', 'Cancel the whole registration instead. The payment covers all its categories.', 'PAY-1 one category cannot be dropped after paying');

-- A rejection sends both entries back; paying again and approving gives one ticket.
select pg_temp.as_user(75);
select lives_ok($$select public.reject_payment(current_setting('test.pay')::uuid, 'Unreadable screenshot.')$$, 'PAY-2 the approver rejects the payment');
select is((select count(*)::int from public.entries where user_id = 'aaaaaaaa-0000-4000-8000-000000000072' and status = 'pending_payment'), 2, 'PAY-2 both entries wait for a new payment');
select pg_temp.as_user(72);
select lives_ok($$select set_config('test.pay', public.submit_payment(current_setting('test.lead')::uuid, '402700015534', current_setting('test.lead') || '/b.jpg')::text, true)$$, 'PAY-1 the artist pays again');
select pg_temp.as_user(75);
select lives_ok($$select public.approve_payment(current_setting('test.pay')::uuid, gen_random_uuid(), repeat('b', 64))$$, 'PAY-2 the approver approves the one payment');
select is((select count(*)::int from public.tickets t join public.entries e on e.id = t.entry_id where e.user_id = 'aaaaaaaa-0000-4000-8000-000000000072'), 1, 'TIX-1 one ticket for both categories');
select is((select count(*)::int from public.entries where user_id = 'aaaaaaaa-0000-4000-8000-000000000072' and status = 'approved'), 2, 'PAY-2 both entries are approved');

-- The gate sees one ticket that names every category.
select pg_temp.as_user(76);
select is(public.check_in('cccccccc-0000-4000-8000-000000000071', repeat('b', 64)) ->> 'category', 'Breaking 1v1 + Popping Solo', 'TIX-2 the scan names every category');
select is(public.check_in('cccccccc-0000-4000-8000-000000000071', repeat('b', 64)) ->> 'result', 'already', 'TIX-2 the second scan says already checked in');
select is((select category from public.gate_list('cccccccc-0000-4000-8000-000000000071')), 'Breaking 1v1 + Popping Solo', 'TIX-3 the gate list names every category');

-- Artist 73 drops one category before paying, then cancels the rest together.
select pg_temp.as_user(73);
select lives_ok($$select set_config('test.lead2', public.register_entries(array['dddddddd-0000-4000-8000-000000000071', 'dddddddd-0000-4000-8000-000000000072']::uuid[])::text, true)$$, 'REG-1 another artist enters two categories');
select lives_ok($$select public.cancel_entry((select id from public.entries where lead_entry_id = current_setting('test.lead2')::uuid))$$, 'REG-1 one category can be dropped before paying');
select lives_ok($$select public.cancel_entry(current_setting('test.lead2')::uuid)$$, 'REG-1 cancelling the lead cancels the registration');
select is((select count(*)::int from public.entries where user_id = 'aaaaaaaa-0000-4000-8000-000000000073' and status <> 'cancelled' and category_id <> 'dddddddd-0000-4000-8000-000000000075'), 0, 'REG-1 nothing stays registered');

select * from finish();
rollback;

-- PUB-4, ADM-5: the "Talk to us" form. Anyone sends through submit_lead; only the super admin reads.
-- Cast: a dancer (user 51), super admin (52), a visitor with no login.
begin;
delete from public.leads;
select plan(16);

create function pg_temp.u(n integer) returns uuid language sql immutable
as $$ select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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

insert into auth.users (id, email, aud, role, instance_id)
select pg_temp.u(n), 'lead-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[51, 52]) as n;
delete from public.user_roles where role = 'super_admin';
insert into public.user_roles (user_id, role) values (pg_temp.u(52), 'super_admin');

-- A visitor
select pg_temp.as_anon();
select lives_ok(
  $$select public.submit_lead('  Rhea Menon ', '9845012111', ' Kochi ', '', 'Battle', null, '', '')$$,
  'PUB-4 a visitor sends the form with only the required fields');
select throws_ok(
  $$insert into public.leads (name, phone, city, event_type) values ('Direct', '9845012112', 'Kochi', 'Battle')$$,
  '42501', null, 'PUB-4 a visitor cannot write the table around the rate limit');
select throws_ok($$select * from public.leads$$, '42501', null, 'PUB-4 a visitor cannot read requests');
select throws_ok($$update public.leads set status = 'closed'$$, '42501', null, 'PUB-4 a visitor cannot change requests');
select lives_ok(
  $$select public.submit_lead('Bot', '9845012113', 'Kochi', '', 'Battle', null, 'spam', 'http://spam.example')$$,
  'PUB-4 a filled honeypot gets no error');
select lives_ok(
  $$select public.submit_lead('Rhea Menon', '9845012111', 'Kochi', '', 'Battle', null, 'second', '')$$,
  'PUB-4 a second request from one phone number is fine');
select lives_ok(
  $$select public.submit_lead('Rhea Menon', '9845012111', 'Kochi', '', 'Battle', null, 'third', '')$$,
  'PUB-4 so is a third');
select throws_ok(
  $$select public.submit_lead('Rhea Menon', '9845012111', 'Kochi', '', 'Battle', null, 'fourth', '')$$,
  '54000', 'We already have your request. We will call you soon.',
  'PUB-4 a fourth request in an hour is stopped');
select throws_ok(
  $$select public.submit_lead('Bad Phone', '12345', 'Kochi', '', 'Battle', null, '', '')$$,
  '23514', null, 'PUB-4 a bad phone number is refused');

-- A logged-in person who is not the super admin
select pg_temp.as_user(51);
select lives_ok(
  $$select public.submit_lead('Dev Rao', '9845012114', 'Pune', 'Rao Studio', 'Workshop', date '2027-02-14', 'Two rooms', '')$$,
  'PUB-4 a logged-in person can send the form too');
select is((select count(*)::int from public.leads), 0, 'PUB-4 another user cannot read requests');
select throws_ok(
  $$insert into public.leads (name, phone, city, event_type) values ('Direct', '9845012115', 'Pune', 'Battle')$$,
  '42501', null, 'PUB-4 another user cannot write the table directly');
update public.leads set status = 'closed';
reset role;
select is(
  (select count(*)::int from public.leads where status <> 'new'), 0,
  'PUB-4 another user cannot change a request');

-- The super admin
select pg_temp.as_user(52);
select is((select count(*)::int from public.leads), 4, 'PUB-4 four requests are saved, without the honeypot one');
select results_eq(
  $$select name, city, organization, message, status from public.leads where phone = '9845012111' and message = ''$$,
  $$values ('Rhea Menon'::text, 'Kochi'::text, ''::text, ''::text, 'new'::text)$$,
  'PUB-4 the request is stored trimmed and marked new');
select results_eq(
  $$select organization, event_type, expected_date, message from public.leads where phone = '9845012114'$$,
  $$values ('Rao Studio'::text, 'Workshop'::text, date '2027-02-14', 'Two rooms'::text)$$,
  'PUB-4 every field of the form reaches the super admin');

reset role;
select * from finish();
rollback;

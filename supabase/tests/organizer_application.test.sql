-- ORG-1: a dancer applies to become an organizer. They add and read their own application only.
-- Cast: applicant (user 41), another dancer (42), super admin (43), a visitor with no login.
begin;
-- Start from an empty catalogue: the development seed (supabase/seed.sql) is rolled back with the test.
delete from public.events;
delete from public.organizers;
select plan(20);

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
select pg_temp.u(n), 'org1-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[41, 42, 43]) as n;
delete from public.user_roles where role = 'super_admin';
insert into public.user_roles (user_id, role) values (pg_temp.u(43), 'super_admin');

-- The applicant
select pg_temp.as_user(41);
select lives_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (auth.uid(), 'Floor Theory', 'Delhi', '9845012399', '@floortheory', 'floor@oksbi')$$,
  'ORG-1 a dancer applies for their own account');
select is(
  (select status from public.organizers where owner_id = auth.uid()), 'pending',
  'ORG-1 a new application waits for the super admin');
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (auth.uid(), 'Floor Theory Two', 'Delhi', '9845012399', '@floortheory', 'floor@oksbi')$$,
  '23505', null, 'ORG-1 a second application from the same account is refused');
select throws_ok(
  $$update public.organizers set status = 'approved' where owner_id = auth.uid()$$,
  '42501', null, 'ORG-1 an applicant cannot approve themselves');

-- Another dancer
select pg_temp.as_user(42);
select is((select count(*)::int from public.organizers), 0, 'ORG-1 another dancer cannot read the application');
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (pg_temp.u(41), 'Not Mine', 'Delhi', '9845012398', '@notmine', 'not@oksbi')$$,
  '42501', null, 'ORG-1 nobody can apply in another person''s name');
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id, status)
    values (auth.uid(), 'Shortcut', 'Delhi', '9845012397', '@shortcut', 'short@oksbi', 'approved')$$,
  '42501', null, 'ORG-1 an application cannot arrive already approved');
update public.organizers set upi_id = 'thief@oksbi' where owner_id = pg_temp.u(41);
reset role;
select is(
  (select upi_id from public.organizers where owner_id = pg_temp.u(41)), 'floor@oksbi',
  'ORG-1 another dancer cannot change the application');

-- A visitor
select pg_temp.as_anon();
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (pg_temp.u(42), 'Visitor', 'Delhi', '9845012396', '@visitor', 'visit@oksbi')$$,
  '42501', null, 'ORG-1 a visitor cannot apply without logging in');
select throws_ok(
  $$select * from public.organizers$$,
  '42501', null, 'ORG-1 a visitor cannot read applications');
select is(
  (select count(*)::int from public.public_organizers), 0,
  'ORG-1 a waiting application is not shown on public pages');

-- The super admin
select pg_temp.as_user(43);
select is(
  (select phone from public.organizers where owner_id = pg_temp.u(41)), '9845012399',
  'ORG-1 the super admin sees the application');
select lives_ok(
  $$select public.admin_decide_organizer(
      (select id from public.organizers where owner_id = pg_temp.u(41)), 'rejected', 'Add a working link')$$,
  'ORG-1 the super admin rejects with a reason');

-- The applicant after the decision
select pg_temp.as_user(41);
select results_eq(
  $$select status, decision_reason from public.organizers where owner_id = auth.uid()$$,
  $$values ('rejected'::text, 'Add a working link'::text)$$,
  'ORG-1 the applicant sees the decision and the reason');
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (auth.uid(), 'Again', 'Delhi', '9845012399', '@again', 'again@oksbi')$$,
  '23505', null, 'ORG-1 a rejected account cannot send a second application');

-- Values the form should have caught are refused by the database too.
select pg_temp.as_user(42);
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (auth.uid(), 'Bad Phone', 'Delhi', '12345', '@bad', 'bad@oksbi')$$,
  '23514', null, 'ORG-1 a bad phone number is refused');
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (auth.uid(), 'Bad UPI', 'Delhi', '9845012395', '@bad', 'not-a-upi')$$,
  '23514', null, 'ORG-1 a bad UPI ID is refused');
select throws_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (auth.uid(), 'Long Link', 'Delhi', '9845012395', repeat('a', 201), 'long@oksbi')$$,
  '23514', null, 'ORG-1 a link over 200 characters is refused');
select lives_ok(
  $$insert into public.organizers (owner_id, name, city, phone, social, upi_id)
    values (auth.uid(), 'Second Studio', 'Pune', '9845012395', '@second', 'second_studio@oksbi')$$,
  'ORG-1 the other dancer can apply for themselves');
select is((select count(*)::int from public.organizers), 1, 'ORG-1 and still sees only their own row');

reset role;
select * from finish();
rollback;

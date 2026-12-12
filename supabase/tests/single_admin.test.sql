-- ADM-1: one super admin who holds no other role.
-- Cast: user 61 (the super admin), 62 (an organizer), 63 (a plain audience member).
begin;
select plan(7);

create function pg_temp.u(n integer) returns uuid language sql immutable
as $$ select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

delete from public.user_roles where role = 'super_admin';
insert into auth.users (id, email, aud, role, instance_id)
select pg_temp.u(n), 'admin-only-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[61, 62, 63]) as n;
insert into public.user_roles (user_id, role) values (pg_temp.u(61), 'super_admin'), (pg_temp.u(62), 'organizer');

select throws_ok(
  $$insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000063', 'super_admin')$$,
  '23505', null, 'ADM-1 a second account cannot become super admin');
select throws_ok(
  $$insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000061', 'organizer')$$,
  '23514', null, 'ADM-1 the super admin cannot also be an organizer');
select throws_ok(
  $$insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000061', 'artist')$$,
  '23514', null, 'ADM-1 the super admin cannot also be an artist');
select throws_ok(
  $$update public.user_roles set role = 'super_admin' where user_id = 'aaaaaaaa-0000-4000-8000-000000000062'$$,
  '23514', null, 'ADM-1 an organizer cannot be changed into a second super admin');

delete from public.user_roles where role = 'super_admin';
select throws_ok(
  $$insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000062', 'super_admin')$$,
  '23514', null, 'ADM-1 an organizer cannot be made super admin');
select lives_ok(
  $$insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000063', 'super_admin')$$,
  'ADM-1 a plain account can be made the super admin');
select lives_ok(
  $$insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000063', 'super_admin') on conflict do nothing$$,
  'ADM-1 setting the same super admin again is safe');

select * from finish();
rollback;

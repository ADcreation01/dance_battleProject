-- PRO-3: one artist, one account. The phone number is private and belongs to one artist.
-- Cast: artists 71 and 72, a person who is not an artist (73), the super admin (74).
begin;
select plan(12);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'one-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[71, 72, 73, 74]) as n;
delete from public.user_roles where role = 'super_admin';
insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000074', 'super_admin');

select pg_temp.as_user(71);
select lives_ok($$select public.become_artist('+91 98450 12345')$$, 'PRO-3 an artist turns on the profile with a phone number');
select pg_temp.as_user(72);
select throws_ok($$select public.become_artist('098450-12345')$$, 'P0001',
  'This phone number already belongs to another artist profile. Log in with that account instead.',
  'PRO-3 the same number written another way is refused for a second account');
select throws_ok($$select public.become_artist('12345')$$, 'P0001',
  'Enter a 10-digit Indian mobile number, like 98450 12345.', 'PRO-3 a short number is refused');
select is((select count(*)::int from public.user_roles where user_id = 'aaaaaaaa-0000-4000-8000-000000000072' and role = 'artist'),
  0, 'PRO-3 the refused account did not become an artist');
select lives_ok($$select public.become_artist('9845012346')$$, 'PRO-3 a different number is fine');

select is((select count(*)::int from public.artist_contacts), 1, 'PRO-3 an artist can read only their own number');
select pg_temp.as_user(71);
select is((select phone from public.artist_contacts), '9845012345', 'PRO-3 the number is saved as 10 digits');
select throws_ok($$insert into public.artist_contacts (user_id, phone) values (auth.uid(), '9845012399')$$, '42501', null,
  'PRO-3 the number cannot be written around the function');

select pg_temp.as_user(73);
select throws_ok($$select public.set_artist_phone('9845012377')$$, 'P0001', 'Turn on your artist profile first.',
  'PRO-3 only an artist can set an artist phone');
select pg_temp.as_user(71);
select throws_ok($$select public.set_artist_phone('9845012346')$$, 'P0001', null,
  'PRO-3 an artist cannot change to a number another artist has');

select pg_temp.as_user(74);
select is((select count(*)::int from public.artist_contacts), 2, 'PRO-3 the super admin can read the numbers');
reset role;
set local role anon;
select throws_ok($$select count(*) from public.artist_contacts$$, '42501', null, 'PRO-3 a visitor cannot read the numbers');

select * from finish();
rollback;

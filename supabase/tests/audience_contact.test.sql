-- REG-2: an audience buyer's name, phone and city are saved (name and city on the profile, phone private).
-- Cast: a buyer (81), an artist (82), another person (83), the super admin (84).
begin;
select plan(11);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'buyer-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[81, 82, 83, 84]) as n;
delete from public.user_roles where role = 'super_admin';
insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000084', 'super_admin');
insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000082', 'artist');
update public.profiles set name = 'Stage Zoya', city = 'Pune' where id = 'aaaaaaaa-0000-4000-8000-000000000082';

select pg_temp.as_user(81);
select lives_ok($$select public.save_my_contact('Neel Watcher', '+91 98450 12345', 'Kolkata')$$,
  'REG-2 a buyer saves name, phone and city');
select is((select name from public.profiles where id = auth.uid()), 'Neel Watcher',
  'REG-2 the profile (queue, gate, ticket) now shows the typed name');
select is((select city from public.profiles where id = auth.uid()), 'Kolkata', 'REG-2 the city is saved');
select is((select phone from public.audience_contacts), '9845012345', 'REG-2 the phone is saved as 10 digits');
select throws_ok($$select public.save_my_contact('N', '9845012345', 'Kolkata')$$, 'P0001', 'Enter your full name.',
  'REG-2 a one-letter name is refused');
select throws_ok($$select public.save_my_contact('Neel Watcher', '12345', 'Kolkata')$$, 'P0001',
  'Enter a 10-digit Indian mobile number, like 98450 12345.', 'REG-2 a short phone is refused');
select throws_ok($$insert into public.audience_contacts (user_id, phone) values (auth.uid(), '9845012399')$$, '42501', null,
  'REG-2 the phone cannot be written around the function');

select pg_temp.as_user(82);
select lives_ok($$select public.save_my_contact('Someone Else', '9845012345', 'Delhi')$$,
  'REG-2 the same phone can be used by a second person');
select is((select name || '/' || city from public.profiles where id = auth.uid()), 'Stage Zoya/Pune',
  'REG-2 an artist''s own profile name and city are not overwritten');

select pg_temp.as_user(83);
select is((select count(*)::int from public.audience_contacts), 0, 'REG-2 another person cannot read the numbers');

select pg_temp.as_user(84);
select is((select count(*)::int from public.audience_contacts), 2, 'REG-2 the super admin can read the numbers');

select * from finish();
rollback;

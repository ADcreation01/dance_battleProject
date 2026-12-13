-- PRO-3: the artist says whether they have been a judge. Public to read, only the owner can change it.
-- Cast: artist 61, another person 62.
begin;
select plan(5);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'jd-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[61, 62]) as n;
update public.profiles set handle = 'jd61' where id = 'aaaaaaaa-0000-4000-8000-000000000061';

select is((select judge_declared from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000061'), false,
  'PRO-3 nobody is a declared judge until they say so');

select pg_temp.as_user(61);
select lives_ok($$update public.profiles set judge_declared = true where id = auth.uid()$$,
  'PRO-3 an artist declares they have been a judge');

select pg_temp.as_user(62);
update public.profiles set judge_declared = false where id = 'aaaaaaaa-0000-4000-8000-000000000061';
select is((select judge_declared from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000061'), true,
  'PRO-3 another person cannot change the declaration');

reset role;
set local role anon;
select is((select judge_declared from public.profiles where handle = 'jd61'), true,
  'PRO-3 the public page can read the declaration');
select throws_ok($$update public.profiles set judge_declared = false where handle = 'jd61'$$, '42501', null,
  'PRO-3 a visitor cannot change it');

select * from finish();
rollback;

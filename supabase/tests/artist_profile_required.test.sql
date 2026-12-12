-- REG-1: registering in a category needs a turned-on, filled artist profile. Audience tickets do not.
-- Cast: organizer (81), dancers 82 to 86 with different profiles.
begin;
delete from public.events;
delete from public.organizers;
select plan(9);

create function pg_temp.as_user(n integer) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0')), 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (id, email, aud, role, instance_id)
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'apr-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[81, 82, 83, 84, 85, 86]) as n;
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000081', 'aaaaaaaa-0000-4000-8000-000000000081', 'Apr Org', 'Pune', '9845012381', '@apr', 'apr@okaxis', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, status)
values ('cccccccc-0000-4000-8000-000000000081', 'bbbbbbbb-0000-4000-8000-000000000081', 'Apr Jam', 'apr-jam', 'p.jpg', 'Hall', 'Pune', now() + interval '30 days', 'published');
insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at) values
  ('dddddddd-0000-4000-8000-000000000081', 'cccccccc-0000-4000-8000-000000000081', '1v1', '1v1', 1, 30000, 50, now() + interval '29 days'),
  ('dddddddd-0000-4000-8000-000000000082', 'cccccccc-0000-4000-8000-000000000081', 'Audience ticket', 'audience', 1, 20000, 50, now() + interval '29 days');

-- 82: no artist role, empty profile. 83: role, but no bio. 84: role, filled, no style.
-- 85: role and a filled profile. 86: filled profile but never turned the artist profile on.
insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-0000-4000-8000-000000000083', 'artist'), ('aaaaaaaa-0000-4000-8000-000000000084', 'artist'), ('aaaaaaaa-0000-4000-8000-000000000085', 'artist');
update public.profiles set handle = 'p83', city = 'Pune', bio = '   ', styles = '{popping}' where id = 'aaaaaaaa-0000-4000-8000-000000000083';
update public.profiles set handle = 'p84', city = 'Pune', bio = 'Hi', styles = '{}' where id = 'aaaaaaaa-0000-4000-8000-000000000084';
update public.profiles set handle = 'p85', city = 'Pune', bio = 'Hi', styles = '{popping}' where id = 'aaaaaaaa-0000-4000-8000-000000000085';
update public.profiles set handle = 'p86', city = 'Pune', bio = 'Hi', styles = '{popping}' where id = 'aaaaaaaa-0000-4000-8000-000000000086';

select pg_temp.as_user(82);
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000081')$$, 'P0001',
  'Complete your artist profile before you register.', 'REG-1 a dancer with no artist profile cannot register');
select pg_temp.as_user(83);
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000081')$$, 'P0001',
  'Complete your artist profile before you register.', 'REG-1 a blank bio is not a filled profile');
select pg_temp.as_user(84);
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000081')$$, 'P0001',
  'Complete your artist profile before you register.', 'REG-1 a profile with no style is not filled');
select pg_temp.as_user(86);
select throws_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000081')$$, 'P0001',
  'Complete your artist profile before you register.', 'REG-1 a filled profile that was never turned on is not enough');
select pg_temp.as_user(85);
select lives_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000081')$$,
  'REG-1 a turned-on, filled artist profile registers (no verification needed)');

-- Audience tickets are for people who only watch.
select pg_temp.as_user(82);
select lives_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000082')$$,
  'REG-1 an audience ticket needs no artist profile');

-- The check function cannot be called to look at someone else's profile.
select throws_ok($$select private.artist_profile_ready('aaaaaaaa-0000-4000-8000-000000000085')$$, '42501', null,
  'REG-1 nobody can probe another person through the check function');

-- Saving the profile is enough to unlock registering.
reset role;
update public.profiles set bio = 'Now filled', handle = 'p82', city = 'Pune', styles = '{locking}' where id = 'aaaaaaaa-0000-4000-8000-000000000082';
insert into public.user_roles (user_id, role) values ('aaaaaaaa-0000-4000-8000-000000000082', 'artist');
select pg_temp.as_user(82);
select lives_ok($$select public.register_entry('dddddddd-0000-4000-8000-000000000081')$$,
  'REG-1 after turning on and filling the profile, the same dancer can register');
select pg_temp.as_user(83);
select is((select count(*)::int from public.entries where category_id = 'dddddddd-0000-4000-8000-000000000081' and user_id = 'aaaaaaaa-0000-4000-8000-000000000083'),
  0, 'REG-1 the blocked dancers left no entry behind');

select * from finish();
rollback;

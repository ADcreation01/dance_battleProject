-- REG-1, EVT-2: one artist registers in categories of several dance styles, preset or custom, and
-- keeps several styles on their profile.
-- Cast: organizer 81, artist 82.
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
select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'rst-' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[81, 82]) as n;
insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-0000-4000-8000-000000000081', 'organizer'),
  ('aaaaaaaa-0000-4000-8000-000000000082', 'artist');
update public.profiles set handle = 'rst82', city = 'Pune', bio = 'I dance.', styles = '{Breaking}'
where id = 'aaaaaaaa-0000-4000-8000-000000000082';
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status) values
  ('bbbbbbbb-0000-4000-8000-000000000081', 'aaaaaaaa-0000-4000-8000-000000000081', 'Stage Night', 'Pune', '9845012381', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status) values
  ('cccccccc-0000-4000-8000-000000000081', 'bbbbbbbb-0000-4000-8000-000000000081', 'Styles Jam', 'styles-jam', 'p.jpg', 'Hall', 'Pune', now() + interval '30 days', now() + interval '31 days', 'published');
insert into public.categories (id, event_id, name, style, format, entry_size, price_paise, capacity, closes_at) values
  ('dddddddd-0000-4000-8000-000000000081', 'cccccccc-0000-4000-8000-000000000081', 'Breaking 1v1', 'Breaking', '1v1', 1, 30000, 10, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000082', 'cccccccc-0000-4000-8000-000000000081', 'Popping Solo stage', 'Popping', 'solo_stage', 1, 20000, 10, now() + interval '20 days'),
  ('dddddddd-0000-4000-8000-000000000083', 'cccccccc-0000-4000-8000-000000000081', 'Under 16 showdown', 'Tutting', '1v1', 1, 10000, 10, now() + interval '20 days');

-- The artist enters a preset style and a different one in a single registration.
select pg_temp.as_user(82);
select lives_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000081', 'dddddddd-0000-4000-8000-000000000082']::uuid[])$$,
  'REG-1 an artist registers in categories of two different styles at once');
select is((select count(distinct c.style)::int from public.entries e join public.categories c on c.id = e.category_id where e.user_id = 'aaaaaaaa-0000-4000-8000-000000000082'), 2,
  'REG-1 the two entries sit under two different styles');

-- Later, the same artist adds a category under a custom style the organizer typed.
select lives_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000083']::uuid[])$$,
  'REG-1 the same artist adds a category under a custom style later');
select is((select count(distinct c.style)::int from public.entries e join public.categories c on c.id = e.category_id where e.user_id = 'aaaaaaaa-0000-4000-8000-000000000082'), 3,
  'REG-1 the artist now has entries under three styles');
select throws_ok($$select public.register_entries(array['dddddddd-0000-4000-8000-000000000083']::uuid[])$$, 'P0001', 'You are already registered in this category.',
  'REG-1 the same category still cannot be entered twice');

-- The profile holds several styles, preset or typed, and the artist edits them.
select lives_ok($$update public.profiles set styles = '{Breaking,Popping,Tutting}' where id = 'aaaaaaaa-0000-4000-8000-000000000082'$$,
  'PRO-3 an artist keeps several styles, including one they typed');
select is((select array_length(styles, 1) from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000082'), 3, 'PRO-3 all three styles are saved');

-- Another artist cannot edit these styles.
select pg_temp.as_user(81);
select lives_ok($$update public.profiles set styles = '{Hacked}' where id = 'aaaaaaaa-0000-4000-8000-000000000082'$$,
  'PRO-3 an update by someone else runs but touches nothing');
select pg_temp.as_user(82);
select is((select styles from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000082'), '{Breaking,Popping,Tutting}'::text[],
  'PRO-3 nobody else can change an artist''s styles');

select * from finish();
rollback;

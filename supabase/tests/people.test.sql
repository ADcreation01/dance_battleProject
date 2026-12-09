-- Crews and public people views (PRO-1, PRO-2, REG-2).
-- Cast: captain (user 21), member (22), invited-only (23), outsider (9), organizer (2), artist (31).
begin;
delete from public.events;
delete from public.organizers;
select plan(15);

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
select pg_temp.u(n), 'user' || n || '@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'
from unnest(array[2, 9, 21, 22, 23, 31]) as n;
update public.profiles set name = v.name, handle = v.handle
from (values (21, 'Captain', 'captain'), (22, 'Member', 'member'), (31, 'Kaizen', 'kaizen')) as v (n, name, handle)
where public.profiles.id = pg_temp.u(v.n);
insert into public.user_roles (user_id, role, verified) values
  (pg_temp.u(2), 'organizer', false), (pg_temp.u(31), 'artist', true);
insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, status)
values ('bbbbbbbb-0000-4000-8000-000000000001', pg_temp.u(2), 'Stage Night', 'Bengaluru', '9845012345', '@sn', 'sn@okhdfcbank', 'approved');
insert into public.events (id, organizer_id, title, slug, poster_url, venue, city, starts_at, ends_at, status) values
  ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 'Winter Clash', 'winter-clash', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '30 days', now() + interval '31 days', 'published'),
  ('cccccccc-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'Secret Jam', 'secret-jam', 'p.jpg', 'Hall', 'Bengaluru', now() + interval '40 days', now() + interval '41 days', 'draft');
insert into public.event_staff (event_id, user_id, role, status) values
  ('cccccccc-0000-4000-8000-000000000001', pg_temp.u(31), 'judge', 'active'),
  ('cccccccc-0000-4000-8000-000000000002', pg_temp.u(31), 'judge', 'active');

-- Creating a crew makes the captain an active member.
select pg_temp.as_user(21);
create function pg_temp.crew() returns uuid language sql stable as $$ select id from public.crews where slug = 'rhythm-republic' $$;
insert into public.crews (name, slug, city, styles, captain_id)
values ('Rhythm Republic', 'rhythm-republic', 'Bengaluru', '{Breaking}', pg_temp.u(21));
select is((select status from public.crew_members where crew_id = pg_temp.crew() and user_id = pg_temp.u(21)), 'active',
  'PRO-2: the captain is an active member from the start');

-- Invite two people; one accepts.
select public.invite_crew_member(pg_temp.crew(), 'user22@example.com');
select public.invite_crew_member(pg_temp.crew(), 'user23@example.com');
select pg_temp.as_user(22);
select public.accept_crew_invite(pg_temp.crew());

-- The captain cannot leave.
select pg_temp.as_user(21);
select throws_ok($$delete from public.crew_members where crew_id = pg_temp.crew() and user_id = pg_temp.u(21)$$,
  '42501', null, 'PRO-2: the captain cannot leave while captain');

-- Handing over.
select throws_ok($$select public.transfer_captaincy(pg_temp.crew(), pg_temp.u(23))$$,
  'P0001', null, 'PRO-2: cannot hand the crew to someone who has only been invited');
select pg_temp.as_user(22);
select throws_ok($$select public.transfer_captaincy(pg_temp.crew(), pg_temp.u(22))$$,
  '42501', null, 'PRO-2: a member cannot hand over the crew');
select pg_temp.as_user(9);
select throws_ok($$select public.transfer_captaincy(pg_temp.crew(), pg_temp.u(22))$$,
  '42501', null, 'PRO-2: an outsider cannot hand over the crew');
select pg_temp.as_anon();
select throws_ok($$select public.transfer_captaincy(pg_temp.crew(), pg_temp.u(22))$$,
  '42501', null, 'PRO-2: a visitor cannot call it');

select pg_temp.as_user(21);
select lives_ok($$select public.transfer_captaincy(pg_temp.crew(), pg_temp.u(22))$$, 'PRO-2: the captain hands the crew to an active member');
select is((select captain_id from public.crews where id = pg_temp.crew()), pg_temp.u(22), 'PRO-2: the member is now captain');
select is((select status from public.crew_members where crew_id = pg_temp.crew() and user_id = pg_temp.u(21)), 'active',
  'PRO-2: the old captain stays on as a member');
select throws_ok($$select public.invite_crew_member(pg_temp.crew(), 'user9@example.com')$$,
  '42501', null, 'PRO-2: the old captain can no longer invite');

-- A member can leave once they are not captain.
select lives_ok($$delete from public.crew_members where crew_id = pg_temp.crew() and user_id = pg_temp.u(21)$$,
  'PRO-2: a member can leave the crew');

-- Deleting the crew still works for its captain.
select pg_temp.as_user(22);
select lives_ok($$delete from public.crews where id = pg_temp.crew()$$, 'PRO-2: the captain can delete the crew with its captain row');

-- Public views.
select pg_temp.as_anon();
select is((select string_agg(user_id::text || ':' || verified, ',') from public.public_artists), pg_temp.u(31)::text || ':true',
  'PRO-3: visitors see verified artists, and only artists');
select is((select count(*)::integer from public.public_event_judges), 1, 'SHR-5: visitors see the judges of published events only, not drafts');
select is((select handle from public.public_event_judges), 'kaizen', 'SHR-5: judges are shown by profile handle');

select * from finish();
rollback;

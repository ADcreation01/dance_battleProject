-- Local development data only: runs on `pnpm db:reset`, never on staging or production.
-- Everything here is made up. Log in with any of these emails; the 6-digit code arrives in Mailpit
-- (http://127.0.0.1:54324). Staff invited by email are attached on their first login.
--   organizer@battlekrew.test   owns Stage Night Collective and its events
--   approver@battlekrew.test    approves payments for Winter Clash
--   gate@battlekrew.test        scans tickets at Winter Clash
--   judge@battlekrew.test       judges Winter Clash
--   dancer@battlekrew.test      a dancer with no entries yet
--   admin@battlekrew.test       the super admin: approvals, moderation, artists, leads

-- The empty-string tokens and the dates matter: the login service cannot read a user that has nulls there.
insert into auth.users (
  id, email, aud, role, instance_id, email_confirmed_at, raw_user_meta_data, raw_app_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current,
  reauthentication_token, phone_change, phone_change_token, created_at, updated_at
) values
  ('5eed0000-0000-4000-8000-000000000001', 'organizer@battlekrew.test', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', now(), '{"name": "Stage Night"}', '{"provider": "email", "providers": ["email"]}', '', '', '', '', '', '', '', '', now(), now()),
  ('5eed0000-0000-4000-8000-000000000002', 'dancer@battlekrew.test', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', now(), '{"name": "Raze"}', '{"provider": "email", "providers": ["email"]}', '', '', '', '', '', '', '', '', now(), now()),
  ('5eed0000-0000-4000-8000-000000000003', 'admin@battlekrew.test', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', now(), '{"name": "Platform Admin"}', '{"provider": "email", "providers": ["email"]}', '', '', '', '', '', '', '', '', now(), now())
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u
where u.id in ('5eed0000-0000-4000-8000-000000000001', '5eed0000-0000-4000-8000-000000000002', '5eed0000-0000-4000-8000-000000000003')
on conflict do nothing;

insert into public.user_roles (user_id, role) values
  ('5eed0000-0000-4000-8000-000000000001', 'organizer'),
  ('5eed0000-0000-4000-8000-000000000003', 'super_admin')
on conflict do nothing;

insert into public.organizers (id, owner_id, name, city, phone, social, upi_id, bank, status) values (
  '5eed0000-0000-4000-8000-0000000000a1', '5eed0000-0000-4000-8000-000000000001',
  'Stage Night Collective', 'Bengaluru', '9845012345', 'https://instagram.com/stagenight', 'stagenight@okhdfcbank',
  '{"account_name": "Stage Night Collective", "account_number": "50200012345678", "ifsc": "HDFC0001234", "bank": "HDFC Bank, Koramangala"}',
  'approved'
) on conflict (id) do nothing;

insert into public.events (id, organizer_id, title, slug, venue, city, about, starts_at, ends_at, tickets_open_at, tickets_close_at, status, venue_lat, venue_lng) values
  ('5eed0000-0000-4000-8000-0000000000e1', '5eed0000-0000-4000-8000-0000000000a1', 'Winter Clash 2026', 'winter-clash-2026',
   'Koramangala Indoor Stadium', 'Bengaluru', 'Breaking, hip-hop and contemporary. One day, three stages.',
   '2026-12-26T05:30:00Z', '2026-12-26T15:30:00Z', '2026-12-01T03:30:00Z', '2026-12-26T08:30:00Z', 'published', 12.9352, 77.6245),
  ('5eed0000-0000-4000-8000-0000000000e2', '5eed0000-0000-4000-8000-0000000000a1', 'Cypher City Vol.3', 'cypher-city-vol-3',
   'Andheri Sports Complex', 'Mumbai', 'Hip-hop and popping cyphers.',
   '2027-01-10T06:30:00Z', '2027-01-10T14:30:00Z', '2026-12-10T03:30:00Z', '2027-01-10T08:30:00Z', 'published', 19.1197, 72.8464)
on conflict (id) do nothing;

insert into public.categories (id, event_id, name, format, entry_size, price_paise, capacity, closes_at, position) values
  ('5eed0000-0000-4000-8000-0000000000c1', '5eed0000-0000-4000-8000-0000000000e1', '1v1 Breaking', '1v1', 1, 30000, 64, '2026-12-25T12:30:00Z', 0),
  ('5eed0000-0000-4000-8000-0000000000c2', '5eed0000-0000-4000-8000-0000000000e1', 'Crew Battle 5v5', 'crew', 5, 120000, 16, '2026-12-25T12:30:00Z', 1),
  ('5eed0000-0000-4000-8000-0000000000c3', '5eed0000-0000-4000-8000-0000000000e1', 'Solo Stage', 'solo_stage', 1, 50000, 40, '2026-12-25T12:30:00Z', 2),
  ('5eed0000-0000-4000-8000-0000000000c4', '5eed0000-0000-4000-8000-0000000000e2', '1v1 Hip-hop', '1v1', 1, 25000, 32, '2027-01-09T12:30:00Z', 0)
on conflict (id) do nothing;

insert into public.event_staff (event_id, invited_email, role, status) values
  ('5eed0000-0000-4000-8000-0000000000e1', 'approver@battlekrew.test', 'approver', 'invited'),
  ('5eed0000-0000-4000-8000-0000000000e1', 'gate@battlekrew.test', 'gate', 'invited'),
  ('5eed0000-0000-4000-8000-0000000000e1', 'judge@battlekrew.test', 'judge', 'invited')
on conflict do nothing;

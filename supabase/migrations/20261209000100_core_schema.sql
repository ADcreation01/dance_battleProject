-- Battlekrew core schema (docs/architecture.md section 4).
-- Tables, constraints, indexes and the helper functions that the policies in the next migration use.
-- RLS is turned on, and policies written, in 20261209000200_rls_policies.sql.

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------

-- Helper functions live in a schema the API does not expose, so they cannot be called as RPC.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------------------------

-- One row per signed-in person. id is the auth user id. No email or phone is stored here: this
-- table is public, apart from rows an admin has hidden.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  handle text unique check (handle ~ '^[a-z0-9_-]{3,30}$'),
  city text check (char_length(city) <= 60),
  bio text check (char_length(bio) <= 400),
  styles text[] not null default '{}',
  avatar_url text,
  banner_url text,
  socials jsonb not null default '{}',
  hidden boolean not null default false,
  hidden_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('artist', 'organizer', 'super_admin')),
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.organizers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  city text not null check (char_length(city) between 2 and 60),
  -- Phone and bank details are private: only the owner and the super admin can read this table.
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  social text not null check (char_length(social) <= 200),
  upi_id text not null check (upi_id ~* '^[a-z0-9._-]{2,}@[a-z]{2,}$'),
  upi_qr_url text,
  bank jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  decision_reason text,
  decided_by uuid references auth.users (id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  logo_url text,
  city text check (char_length(city) <= 60),
  styles text[] not null default '{}',
  captain_id uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.crew_members (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references public.crews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'active')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (crew_id, user_id)
);

-- ---------------------------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------------------------

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.organizers (id),
  title text not null check (char_length(title) between 3 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  poster_url text,
  venue text check (char_length(venue) <= 120),
  city text check (char_length(city) <= 60),
  about text check (char_length(about) <= 600),
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'live', 'done', 'cancelled')),
  cancel_reason text,
  hidden boolean not null default false,
  hidden_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);

-- The 6-digit code judges join with. Kept apart from events, which anyone can read.
create table public.event_codes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.events (id) on delete cascade,
  join_code text not null unique check (join_code ~ '^[0-9]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A person is invited by email before they have an account; the row gets its user_id when they
-- sign in with that email (claim_invites).
create table public.event_staff (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  invited_email text check (invited_email = lower(invited_email)),
  role text not null check (role in ('judge', 'head_judge', 'approver', 'gate', 'host', 'co_organizer')),
  status text not null default 'invited' check (status in ('invited', 'active')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_id is not null or invited_email is not null),
  unique (event_id, user_id),
  unique (event_id, invited_email)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  format text not null check (
    format in ('1v1', '2v2', '3v3', 'crew', 'seven_to_smoke', 'timed_battle', 'audition', 'solo_stage', 'group_choreo', 'workshop')
  ),
  entry_size integer not null default 1 check (entry_size between 1 and 30),
  -- Money is whole paise.
  price_paise integer not null default 0 check (price_paise between 0 and 10000000),
  capacity integer not null check (capacity between 1 and 5000),
  age_min integer check (age_min between 0 and 99),
  age_max integer check (age_max between 0 and 99),
  closes_at timestamptz not null,
  -- method, criteria, weights, rounds, drop_high_low, tie_break, publish_mode, timers, decision_type
  judging jsonb not null default '{}',
  -- What the public may see of the scores: nothing until published, then placements, totals or full sheets.
  results_mode text not null default 'none' check (results_mode in ('none', 'placements', 'totals', 'full')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (age_min is null or age_max is null or age_min <= age_max)
);

-- ---------------------------------------------------------------------------------------------
-- Registration, payment, tickets
-- ---------------------------------------------------------------------------------------------

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  entry_no integer generated always as identity,
  category_id uuid not null references public.categories (id) on delete cascade,
  user_id uuid references auth.users (id),
  crew_id uuid references public.crews (id),
  roster uuid[] not null default '{}',
  status text not null default 'pending_payment' check (
    status in ('pending_payment', 'pending_review', 'approved', 'rejected', 'cancelled', 'no_show')
  ),
  seed integer,
  queue_position integer,
  queue_status text not null default 'waiting' check (queue_status in ('waiting', 'on_stage', 'done', 'absent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A solo entry belongs to a person, a crew entry to a crew.
  check ((user_id is not null) <> (crew_id is not null))
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  amount_paise integer not null check (amount_paise >= 0),
  utr text not null check (utr ~ '^[0-9]{12}$'),
  -- Path in the private payment-proofs bucket. Read only through short-lived signed links.
  proof_path text not null,
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  reject_reason text check (char_length(reject_reason) <= 140),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'rejected' or reject_reason is not null)
);

-- Only the hash of a ticket's token is stored (security rules). The QR token itself is derived on
-- the server from a secret, so the wallet can show it again.
create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null unique references public.entries (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Tournament, judging, live
-- ---------------------------------------------------------------------------------------------

create table public.stages (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  kind text not null check (kind in ('prelim', 'bracket', 'smoke', 'final')),
  size integer check (size between 2 and 512),
  position integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'live', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.battles (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.stages (id) on delete cascade,
  slot integer not null check (slot >= 0),
  entry_a uuid references public.entries (id),
  entry_b uuid references public.entries (id),
  rounds integer not null default 3 check (rounds between 1 and 9),
  current_round integer not null default 1 check (current_round >= 1),
  status text not null default 'pending' check (status in ('pending', 'live', 'decided')),
  -- Set by the organizer when the votes of the current round may be shown (BAT-3).
  reveal boolean not null default false,
  winner uuid references public.entries (id),
  walkover boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stage_id, slot)
);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.battles (id) on delete cascade,
  round integer not null check (round >= 1),
  judge_id uuid not null references auth.users (id),
  choice text not null check (choice in ('a', 'b', 'tie')),
  -- Makes a retry from a flaky connection harmless.
  client_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (battle_id, round, judge_id),
  unique (judge_id, client_id)
);

create table public.scores (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  stage_id uuid not null references public.stages (id) on delete cascade,
  judge_id uuid not null references auth.users (id),
  criterion text not null check (char_length(criterion) between 1 and 40),
  value numeric(5, 2) not null check (value >= 0 and value <= 100),
  client_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stage_id, entry_id, judge_id, criterion),
  unique (judge_id, client_id, criterion)
);

create table public.audition_decisions (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  stage_id uuid not null references public.stages (id) on delete cascade,
  judge_id uuid not null references auth.users (id),
  decision text check (decision in ('pass', 'fail')),
  points integer check (points between 0 and 100),
  rank_position integer check (rank_position >= 1),
  client_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (decision is not null or points is not null or rank_position is not null),
  unique (stage_id, entry_id, judge_id),
  unique (judge_id, client_id)
);

-- What every screen follows. One row per event.
create table public.live_state (
  event_id uuid primary key references public.events (id) on delete cascade,
  category_id uuid references public.categories (id),
  battle_id uuid references public.battles (id),
  entry_id uuid references public.entries (id),
  screen text not null default 'waiting' check (screen in ('waiting', 'battle', 'timed', 'score', 'audition', 'results')),
  round integer not null default 1,
  timer_ends_at timestamptz,
  timer_paused_remaining integer,
  turn_side text check (turn_side in ('a', 'b')),
  turn_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Leads and audit
-- ---------------------------------------------------------------------------------------------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  city text not null check (char_length(city) between 2 and 60),
  organization text not null default '' check (char_length(organization) <= 120),
  event_type text not null check (event_type in ('Battle', 'Stage competition', 'Workshop', 'Something else')),
  expected_date date,
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'new' check (status in ('new', 'contacted', 'converted', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  table_name text not null,
  row_id uuid,
  -- Lets an organizer read the log of their own event.
  event_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Indexes: every foreign key and every column a policy looks at
-- ---------------------------------------------------------------------------------------------

create index on public.user_roles (user_id);
create index on public.crews (captain_id);
create index on public.crew_members (user_id);
create index on public.events (organizer_id);
create index on public.events (status) where hidden = false;
create index on public.event_staff (user_id);
create index on public.event_staff (invited_email);
create index on public.categories (event_id);
create index on public.entries (category_id);
create index on public.entries (user_id);
create index on public.entries (crew_id);
create index on public.payments (entry_id);
create index on public.payments (utr);
create index on public.payments (status);
create index on public.stages (category_id);
create index on public.battles (stage_id);
create index on public.votes (battle_id);
create index on public.votes (judge_id);
create index on public.scores (stage_id, entry_id);
create index on public.scores (judge_id);
create index on public.audition_decisions (stage_id, entry_id);
create index on public.audition_decisions (judge_id);
create index on public.audit_log (event_id);
create index on public.audit_log (table_name, row_id);
create index on public.leads (status);

-- One person or crew holds one live place per category.
create unique index entries_one_per_user on public.entries (category_id, user_id)
  where user_id is not null and status not in ('cancelled', 'rejected', 'no_show');
create unique index entries_one_per_crew on public.entries (category_id, crew_id)
  where crew_id is not null and status not in ('cancelled', 'rejected', 'no_show');

-- An entry has at most one payment waiting or approved; a rejected one stays as history.
create unique index payments_one_active on public.payments (entry_id)
  where status in ('submitted', 'approved');

-- ---------------------------------------------------------------------------------------------
-- updated_at on every table that has the column
-- ---------------------------------------------------------------------------------------------

do $$
declare
  t text;
begin
  for t in
    select table_name
    from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- A profile row appears when someone first signs in.
-- ---------------------------------------------------------------------------------------------

create function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(
      nullif(left(new.raw_user_meta_data ->> 'name', 80), ''),
      nullif(left(split_part(coalesce(new.email, ''), '@', 1), 80), ''),
      'New dancer'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Role helpers for policies and functions. They run as their owner so they can read the tables
-- the caller cannot, and always return a yes or no.
-- ---------------------------------------------------------------------------------------------

create function private.is_super_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'super_admin'
  );
$$;

-- The caller runs an approved organizer account.
create function private.owns_organizer(p_organizer uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.organizers
    where id = p_organizer and owner_id = (select auth.uid()) and status = 'approved'
  );
$$;

-- The caller owns the event's organizer account, or is a co-organizer of the event.
create function private.is_event_team(p_event uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.events e
    join public.organizers o on o.id = e.organizer_id
    where e.id = p_event and o.owner_id = (select auth.uid()) and o.status = 'approved'
  )
  or exists (
    select 1 from public.event_staff s
    where s.event_id = p_event and s.user_id = (select auth.uid())
      and s.role = 'co_organizer' and s.status = 'active'
  );
$$;

-- The caller is on the event team, or an active staff member with one of the roles.
create function private.has_event_role(p_event uuid, p_roles text[]) returns boolean
language sql stable security definer set search_path = public
as $$
  select private.is_event_team(p_event)
  or exists (
    select 1 from public.event_staff s
    where s.event_id = p_event and s.user_id = (select auth.uid())
      and s.status = 'active' and s.role = any (p_roles)
  );
$$;

-- Anyone can see an event that is published and not hidden by an admin.
create function private.event_visible(p_event uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.events where id = p_event and status <> 'draft' and not hidden
  );
$$;

create function private.event_of_category(p_category uuid) returns uuid
language sql stable security definer set search_path = public
as $$
  select event_id from public.categories where id = p_category;
$$;

create function private.event_of_entry(p_entry uuid) returns uuid
language sql stable security definer set search_path = public
as $$
  select c.event_id
  from public.entries e join public.categories c on c.id = e.category_id
  where e.id = p_entry;
$$;

create function private.event_of_stage(p_stage uuid) returns uuid
language sql stable security definer set search_path = public
as $$
  select c.event_id
  from public.stages s join public.categories c on c.id = s.category_id
  where s.id = p_stage;
$$;

create function private.event_of_battle(p_battle uuid) returns uuid
language sql stable security definer set search_path = public
as $$
  select c.event_id
  from public.battles b
  join public.stages s on s.id = b.stage_id
  join public.categories c on c.id = s.category_id
  where b.id = p_battle;
$$;

-- The caller entered this entry: solo, or as captain or active member of the crew.
create function private.owns_entry(p_entry uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.entries e
    where e.id = p_entry
      and (
        e.user_id = (select auth.uid())
        or exists (
          select 1 from public.crews c
          where c.id = e.crew_id and c.captain_id = (select auth.uid())
        )
        or exists (
          select 1 from public.crew_members m
          where m.crew_id = e.crew_id and m.user_id = (select auth.uid()) and m.status = 'active'
        )
      )
  );
$$;

create function private.is_crew_captain(p_crew uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.crews where id = p_crew and captain_id = (select auth.uid())
  );
$$;

create function private.event_has_entries(p_event uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.entries e join public.categories c on c.id = e.category_id
    where c.event_id = p_event
  );
$$;

create function private.category_has_entries(p_category uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.entries where category_id = p_category);
$$;

-- Judges' votes are shown only after the organizer reveals them or the battle is decided.
create function private.votes_revealed(p_battle uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.battles where id = p_battle and (reveal or status = 'decided')
  );
$$;

-- What the public may read of a category's scores.
create function private.results_full(p_stage uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.stages s join public.categories c on c.id = s.category_id
    where s.id = p_stage and c.results_mode = 'full'
  );
$$;

grant execute on all functions in schema private to anon, authenticated;
alter default privileges in schema private grant execute on functions to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Row level security is on for every table from the start. With no policy a table reads as empty
-- and rejects writes; the policies come in the next migration.
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.organizers enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.events enable row level security;
alter table public.event_codes enable row level security;
alter table public.event_staff enable row level security;
alter table public.categories enable row level security;
alter table public.entries enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.stages enable row level security;
alter table public.battles enable row level security;
alter table public.votes enable row level security;
alter table public.scores enable row level security;
alter table public.audition_decisions enable row level security;
alter table public.live_state enable row level security;
alter table public.leads enable row level security;
alter table public.audit_log enable row level security;

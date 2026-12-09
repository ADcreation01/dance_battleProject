---
paths:
  - "supabase/**"
  - "lib/supabase/**"
  - "lib/scoring/**"
  - "lib/bracket/**"
---
# Database rules

- Every new table: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()`,
  `updated_at` with the shared trigger, and `alter table ... enable row level security;` in the same migration.
- Write RLS policies per action (select, insert, update, delete), named `<table>_<action>_<who>`,
  e.g. `payments_select_approver`. Match the permissions table in the feature plan.
- Money, tickets, check-ins, votes, scores, battles and live_state are written only through
  `security definer` functions with `set search_path = public` that check `auth.uid()` and the caller's role
  on that event. Revoke direct insert/update on those tables from `authenticated`.
- RPCs that the judge app or gate call must be idempotent on a `client_id uuid`.
- Store money as integer paise; times as `timestamptz` (UTC).
- Add an index for every foreign key and every column used in RLS predicates.
- Every migration that adds or changes a policy or function has a test in `supabase/tests` covering:
  allowed role succeeds, other roles fail, anonymous fails.
- Never edit an applied migration. Never run destructive SQL against staging or production outside a migration.
- After a migration: `pnpm db:reset && pnpm db:types && pnpm db:test`.
- Keep `lib/scoring` and `lib/bracket` (pure TS) in sync with the SQL functions; both run the same fixtures in tests.

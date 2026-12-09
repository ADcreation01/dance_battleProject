---
name: db-migration
description: Add or change Supabase tables, RLS policies or SQL functions safely with a migration, regenerated types and RLS tests.
---
# Database migration

1. `pnpm db:new <verb_noun>` (e.g. `add_payments_table`).
2. In the migration: table with standard columns, `enable row level security`, one policy per action and role,
   indexes on foreign keys and RLS columns. For money/tickets/votes/scores/battles/live_state, add a
   `security definer` function with `set search_path = public` that checks `auth.uid()` and the event role,
   and revoke direct writes from `authenticated`.
3. Make RPCs called from the judge app or gate idempotent on `client_id`.
4. Add `supabase/tests/<table_or_fn>.test.sql`: allowed role succeeds, other role fails, anonymous fails.
5. Run `pnpm db:reset && pnpm db:types && pnpm db:test`.
6. Update the data model table in docs/architecture.md if columns or access changed.
7. Never edit a migration that has been applied to staging or production; add a new one.

---
name: release-check
description: Pre-production deployment checklist - tests, migrations, budgets, free-plan usage and the event-day smoke test.
---
# Release check

1. `pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e && pnpm db:test` all green.
2. Migrations: list new migrations; confirm applied on UAT (staging) and tested there. Each one must be
   backward compatible (the old site keeps working on the new database); see
   `docs/environments-and-releases.md`. Take a production backup before applying.
3. Budgets: run `judge-perf-check` steps 1–2.
4. Free-plan usage (Supabase dashboard): database < 70% of 500 MB, storage < 70% of 1 GB, egress < 70% of 5 GB.
   If above, tell the product owner before deploying.
5. UAT smoke test on a real phone (the UAT checklist in `docs/environments-and-releases.md`): login with OTP, register, upload proof, approve, ticket shows offline,
   scan at gate, judge votes one battle, battle screen reveals. Also: create an event with a ticket
   window shorter than the event, open it, start the event from the organizer overview, buy a ticket
   after the event started, let the window close, then end the event.
6. Confirm the daily keep-alive workflow ran in the last 24 h.
7. Deploy only after the product owner approves; then repeat step 5 on production with a test event and delete it.

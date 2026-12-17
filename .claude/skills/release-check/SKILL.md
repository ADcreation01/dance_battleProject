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
6. Confirm the daily keep-alive workflow ran in the last 24 h (UAT and production), and the nightly
   backup workflow produced an artifact in the last 24 h.
7. Confirm the commit to release has green CI, was released to UAT by "Release to UAT", and is tagged
   `vN.N.N` on `main`. Deploy only after the product owner approves: start "Release to production" with
   that tag (it backs up, migrates, then deploys; the approver clicks Approve on the `production`
   environment). Then repeat step 5 on production with a test event and delete it.
8. If production is broken: roll the site back in Cloudflare (Workers > battlekrew-prod > Deployments);
   fix the database only with a new migration (`docs/environments-and-releases.md`, section 4).

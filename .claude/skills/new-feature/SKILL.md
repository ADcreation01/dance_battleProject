---
name: new-feature
description: Build one PRD requirement (e.g. PAY-2, JDG-3) end to end - spec check, plan, migration, RLS tests, UI, tests, PR. Use for any new feature work.
---
# Build a PRD requirement

1. **Read the spec.** Find the requirement ID in the PRD (link in CLAUDE.md) and its acceptance criteria.
   Check the permissions table in the feature plan and the data model in docs/architecture.md.
   If anything is unclear or missing, stop and ask; list the exact question.
2. **Plan.** Write a short plan in the PR description draft: tables/functions touched, routes/components,
   tests. Keep the change to one requirement.
3. **Database first** (if needed): use the `db-migration` skill.
4. **Logic.** Pure TS in `lib/` with unit tests named after the requirement ID.
5. **UI.** Use the `ui-screen` skill; match Figma frames; Stage Night tokens only.
6. **Tests.** Unit + RLS + one Playwright path on the 360 px mobile project for the acceptance criteria.
7. **Checks.** `pnpm typecheck && pnpm lint && pnpm test` and the affected e2e spec.
   If the change touches judge/control/screen/gate/offline, run `judge-perf-check`.
8. **PR.** Title `feat(<ID>): <short outcome>`. Body: acceptance criteria as a checklist with how each was verified.

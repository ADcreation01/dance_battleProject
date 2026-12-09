# Battlekrew

Battlekrew is a role-based PWA for dance battles, stage competitions and workshops: event listing, manual UPI payment
with screenshot approval, QR tickets and check-in, a one-tap judge app, a projector battle screen,
tournament flow and leaderboards. Phase 1 goes live **Dec 26, 2026**.

App URL: domain not bought yet. Until then staging runs on Cloudflare's free address
`battlekrew.<account>.workers.dev`; set it as `APP_URL`. Email OTP needs the real domain.

## Source documents (read before building a feature)

- BRD: https://claude.ai/artifact/SKKPF1mYTd3jZSmsvcmzt2
- PRD, Phase 1 (requirement IDs like PAY-2, JDG-3): https://claude.ai/artifact/UF8sjF3er7Y4hP74drfkaU
- Feature plan (panels, formats, permissions table, theme): https://claude.ai/artifact/L6vypxpndGhZ94SsZfucjE
- Architecture and data model: @docs/architecture.md
- Figma: (link added after design sign-off)

If code and the PRD disagree, the PRD wins. If the PRD is unclear, stop and ask; do not invent scope.

## Stack

Next.js 16 App Router + TypeScript (strict) on Cloudflare Workers via `@opennextjs/cloudflare`;
Supabase (Postgres + RLS, Auth email OTP + Google, Storage, Realtime, pg_cron); Tailwind + shadcn/ui +
Framer Motion; React Hook Form + Zod; TanStack Query; Zustand; Dexie for offline; Vitest + Playwright; pnpm.

## Commands

```bash
pnpm dev              # Next dev server
pnpm build            # Next build
pnpm preview          # build + run on the Workers runtime locally (opennextjs-cloudflare)
pnpm typecheck        # tsc --noEmit
pnpm lint             # eslint
pnpm format           # prettier --write
pnpm test             # vitest run
pnpm test:e2e         # playwright (mobile + desktop projects)
pnpm db:start         # supabase start (local)
pnpm db:new <name>    # supabase migration new <name>
pnpm db:reset         # reset local DB, apply migrations + seed
pnpm db:types         # regenerate lib/supabase/types.ts
pnpm db:test          # SQL/RLS tests in supabase/tests
```

## Non-negotiables

1. **Every table has RLS on.** Permissions follow the permissions table in the feature plan. Writes that
   touch money, tickets, votes, scores or brackets go through `security definer` SQL functions that re-check
   the caller's role. Never use the service role key in client code.
2. **Schema changes only through migrations** in `supabase/migrations`. Never edit an applied migration;
   add a new one. Regenerate types after every migration.
3. **Judge app speed is the product.** Tap feedback < 100 ms, vote saved locally first, idempotent
   `client_id` on every vote and score, works offline. No confirm dialogs; use a 3 s undo bar.
4. **Free-plan budgets.** Server bundle ≤ 3 MiB gzip (Workers free), Supabase Realtime only for judges,
   control, gate and battle screen; public live pages use 5 s cached polling. Compress images client-side.
5. **Mobile first.** Design at 360 px wide first, tap targets ≥ 44 px, WCAG AA contrast, respect reduce-motion.
6. **Stage Night theme only through tokens** (see `.claude/rules/frontend.md`). No raw hex in components.
7. **Reference the requirement ID** in PR titles, commit messages and test names, e.g. `feat(PAY-2): approval queue`.
8. **No secrets in the repo.** `.env*` files are blocked by a hook.

## Workflow

- Use the `new-feature` skill for any PRD requirement: read spec → plan → migration → SQL tests → UI → tests.
- Use `db-migration` for schema changes, `ui-screen` for screens from Figma, `judge-perf-check` before
  merging anything under `app/judge`, `app/control`, `app/screen` or `lib/offline`, and `release-check`
  before deploying to production.
- Small PRs (one requirement or less). Each PR lists requirement IDs and how it was tested on a phone viewport.

## Conventions

- Files: `kebab-case.tsx`; components `PascalCase`; hooks `useThing`; server actions in `actions.ts` next to the route.
- Server components by default; `"use client"` only where interaction or realtime needs it.
- Data access through `lib/supabase/{client,server}.ts` and typed queries; no raw fetch to Supabase REST.
- Zod schemas live in `lib/validation` and are shared by forms, server actions and tests.
- Dates stored UTC, shown in IST (`Asia/Kolkata`). Money stored as integer paise.
- Copy is plain English, short, no jargon; errors say what to do next.

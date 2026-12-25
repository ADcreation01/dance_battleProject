# Architecture and technical design: Battlekrew, Phase 1

Status: draft for review, 2026-12-06. Source of truth for product scope: the PRD
(https://claude.ai/artifact/UF8sjF3er7Y4hP74drfkaU). Requirement IDs (AUTH-1, JDG-3, ...) refer to the PRD.

## 1. System overview

```
 Phones / laptops (PWA)                 Cloudflare Workers (free)            Supabase (free)
 ┌──────────────────────────┐  HTTPS   ┌───────────────────────────┐  SQL   ┌──────────────────────┐
 │ Next.js client           │ ───────▶ │ Next.js server (OpenNext) │ ─────▶ │ Postgres + RLS        │
 │ - service worker         │          │ - SSR public pages, cached│        │ - SQL functions (RPC) │
 │ - IndexedDB offline queue│          │ - server actions (secrets)│        │ - pg_cron jobs        │
 │ - Supabase JS client     │ ─────────┼──────── direct, RLS ──────┼──────▶ │ Auth (email OTP,Google)│
 └──────────────────────────┘ realtime └───────────────────────────┘        │ Storage (4 buckets)   │
            ▲  websocket (judges, organizer, battle screen only)              │ Realtime              │
            └──────────────────────────────────────────────────────────────── └──────────────────────┘
                                                                     Email OTP → custom SMTP (Brevo or Resend)
```

- Browser talks to Supabase directly for reads and writes that RLS can protect.
- Anything needing a secret (QR signing, approving payment + issuing ticket, admin actions) runs as a
  Next.js server action or a `security definer` SQL function that re-checks the caller's role.
- Public live pages (live view, leaderboard, event page) are server-rendered and cached at the edge for
  5 seconds, so audiences don't consume Realtime connections (limit: 200 on Supabase Free).

## 2. Stack and versions

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | Next.js 16 (App Router), React, TypeScript strict | Supported by `@opennextjs/cloudflare` (Next 16 and latest 15.x) |
| Hosting | Cloudflare Workers free via `@opennextjs/cloudflare` | Free plan Worker size limit is 3 MiB gzip: keep server deps lean |
| UI | Tailwind CSS, shadcn/ui, Framer Motion, lucide icons | Stage Night tokens in `tailwind` theme |
| Forms and validation | React Hook Form + Zod | Same Zod schemas on client and server |
| Server state | TanStack Query | Realtime events invalidate queries |
| Local state | Zustand | Judge app and run-of-show only |
| Offline | Service worker (Serwist or hand-written) + Dexie (IndexedDB) | Judge votes, scans, ticket wallet |
| Backend | Supabase: Postgres 15+, Auth, Storage, Realtime, pg_cron | Free plan |
| DB workflow | Supabase CLI migrations in `supabase/migrations`, generated TS types | Never edit the DB by hand in production |
| QR | `qrcode` to render; BarcodeDetector API with `@zxing/browser` fallback to scan | |
| Email | Supabase Auth custom SMTP via Brevo or Resend; app emails (ticket) through Brevo's web API | Built-in mailer is 2 emails/hour, not usable; a Worker cannot open SMTP, so app mail uses the web API |
| Errors | Sentry free | Client + server |
| Tests | Vitest (unit), Playwright (e2e, mobile viewport), pgTAP or SQL tests for RLS | |
| Package manager | pnpm | |
| CI | GitHub Actions: typecheck, lint, tests, migrations, daily keep-alive ping | |

## 3. App structure

```
app/
  (site)/                 public, no login: home (live now, upcoming, recent results), events, event/[slug],
                          for-organizers (tool list + talk-to-us form), profiles, about, terms, privacy
  (auth)/login            email OTP + Google
  (app)/                  logged-in shell with role pill + bottom tabs
    dancer/               registrations, ticket wallet
    crew/[crewId]/        crew management (captain)
    artist/               artist profile editor, assignments
    organizer/            events list, event builder, payments queue, staff, results
    admin/                organizer approvals, moderation, verify artists
  live/[eventId]/         shared live battle view (all roles, public)
  flow/[categoryId]/      shared tournament flow (public)
  leaderboard/[categoryId]/ shared event leaderboard (public)
  judge/[eventId]/        judge app (one screen that follows live_state)
  gate/[eventId]/         QR scanner (staff)
  control/[eventId]/      run-of-show control (organizer, host)
  mc/[eventId]/           MC page (organizer, host): the whole run in order, one "Complete and go next" button (LIVE-5)
  screen/[eventId]/       projector battle screen (no login, public data only)
components/  ui/ (shadcn), stage/ (battle screen, bracket, podium), judge/, forms/
lib/         supabase/ (client, server, types), scoring/, bracket/, mc/, offline/, qr/, validation/
supabase/    migrations/, seed.sql, tests/
docs/        architecture.md (this), decisions/ (ADRs)
```

## 4. Data model

All tables have `id uuid pk default gen_random_uuid()`, `created_at`, `updated_at`. RLS is ON for every table.

| Table | Key columns | Read | Write |
| --- | --- | --- | --- |
| profiles | user_id (auth.users), name, handle, city, styles[], avatar_url, banner_url, socials jsonb | public | owner |
| user_roles | user_id, role (artist, organizer, super_admin), verified bool | owner, admin | admin (organizer via approval fn) |
| organizers | owner_id, name, upi_id, upi_qr_url, bank jsonb, status (pending, approved, suspended) | public (approved, minus bank) | owner (draft), admin (status) |
| crews | name, slug, logo_url, city, styles[], captain_id | public | captain |
| crew_members | crew_id, user_id, status (invited, active) | public | captain; member can leave |
| events | organizer_id, title, slug, poster_url, venue, city, about, starts_at, ends_at, tickets_open_at, tickets_close_at (the ticket window: exact date and time, may run past `starts_at`, must end by `ends_at`; required to publish), status (draft, published, live, done, cancelled), cancel_reason, hidden, hidden_reason | public if published and not hidden | organizer team (status changes are checked by a trigger) |
| event_codes | event_id, join_code (6 digits) | organizer team only | `set_event_code` RPC |
| event_staff | event_id, user_id, role (judge, head_judge, approver, gate, host, co_organizer), status | event team | organizer |
| categories | event_id, name, style (dance style, preset or typed; null for older events and audience tickets), format (1v1, 2v2, 3v3, crew, seven_to_smoke, timed_battle, audition, solo_stage, group_choreo, workshop), entry_size, price, capacity, age_min/max, closes_at, judging jsonb (method, criteria, weights, rounds, drop_high_low, tie_break, publish_mode, total_seconds, turn_seconds, performance_seconds, decision_type: pass_fail | points | running_rank) | public if event published | organizer team |
| entries | category_id, user_id or crew_id, roster uuid[], status (pending_payment, pending_review, approved, rejected, cancelled, no_show), seed, queue_position, queue_status (waiting, on_stage, done, absent) | owner, organizer team, assigned judges (name only) | owner (create/cancel), organizer team |
| payments | entry_id, amount_paise, utr (12 digits), proof_path, status (submitted, approved, rejected), reviewed_by, reviewed_at, reject_reason | owner, approvers | RPC only (`submit_payment`, `approve_payment`, `reject_payment`); a rejected payment stays as history and the entry returns to `pending_payment` |
| tickets | entry_id, token_hash (sha256 hex), checked_in_at, checked_in_by | owner, gate staff | RPC only |
| audience_contacts | user_id (pk), phone (10 digits, may repeat, unlike an artist's) | owner, super admin | `save_my_contact(name, phone, city)` RPC only (REG-2): also sets the profile name and city of a person who is not an artist, so the queue, gate and ticket show the typed name |
| ticket_emails | ticket_id (unique, deleted with the ticket), send_after (45 s after the ticket exists), claimed_at, attempts (max 5), sent_at, last_error | nobody (no policy) | database trigger on `tickets`; `claim_ticket_emails` and `finish_ticket_email`, callable only by the server's service role |
| stages | category_id, kind (prelim, bracket, smoke, final), size, order, status | public | organizer team |
| battles | stage_id, slot, entry_a, entry_b, rounds, current_round, status (pending, live, decided), winner, walkover bool | public | RPC only |
| battle_rounds | battle_id, round, a_votes, b_votes, tie_votes, result (a, b, tie) | public (event visible) | RPC only (written when a round closes) |
| votes | battle_id, round, judge_id, choice (a, b, tie), client_id (idempotency) | judge own; everyone once that round is closed | judge via `submit_vote` |
| scores | entry_id, stage_id, judge_id, criterion, value, client_id | judge own; per publish_mode | judge via RPC |
| stage_penalties | stage_id, entry_id, kind (overtime, props, fall, other), points | organizer team, head judge | `set_penalty` RPC only |
| audition_decisions | entry_id, stage_id, judge_id, decision (pass, fail), points, rank_position, client_id | judge own; per publish_mode | judge via RPC |
| leads | name, phone, city, organization, event_type, expected_date, message, status (new, contacted, converted, closed) | super admin | anyone insert (rate limited, captcha-free honeypot); admin update |
| live_state | event_id (pk), category_id, battle_id, entry_id (audition), screen (waiting, battle, score, audition, results), round, timer_ends_at, timer_paused_remaining, turn_side, turn_ends_at | public | host/organizer via RPC |
| audit_log | actor_id, action, table_name, row_id, event_id, before jsonb, after jsonb | admin, organizer for own event | triggers and admin functions only |
| join_attempts | user_id | nobody (function only) | `join_event_as_judge`, to slow down guessing the 6-digit code |

Public views for safe columns of private tables: `public_organizers` (id, name, city of approved organizers) and `public_entries` (name, handle, crew slug of approved entries in visible events). Organizer phone, UPI and bank details, payment proofs and every email stay out of anything public.

### Key SQL functions (security definer, each re-checks role)

- `approve_payment(payment_id, ticket_id, token_hash)` → sets approved, creates the ticket with the hash the server computed, safe to repeat (PAY-2, TIX-1)
- `reject_payment(payment_id, reason)`
- `claim_ticket_emails(limit)` and `finish_ticket_email(id, error)` (service role only): the app's mail route takes the ticket emails that are due (45 s after the ticket was made, so a 30 s undo cancels the mail), sends them and reports back; failed mails are retried later, up to 5 attempts. Crew tickets go to the captain.
- `category_seats_taken()` (REG-1, callable by anyone): seats held per category of public events, as numbers only. It counts every entry that is not cancelled, rejected or a no-show, the same rule `register_entry` uses for capacity, and it includes audience tickets, which `public_entries` leaves out so buyer names stay private. The event page and the catalogue use it for "N of M left".
- `check_in(event_id, token_hash)` → valid / already (at) / not_approved / wrong_event / invalid (TIX-2); idempotent. `sync_check_ins` takes offline scans, earliest wins; `undo_check_in`; `gate_list(event_id)` feeds the offline list (TIX-3) and carries `entry_no`, so staff can find a ticket by the code under the QR
- `ensure_stage(category_id)` (BAT-2, STG-1, AUD-1): the organizer team puts a category on the run of show. The stage kind comes from the format (1v1, 2v2, 3v3, crew, timed battle → bracket; solo stage, group choreo → final; audition → prelim); asking again returns the same stage; only for published or live events. The event setup screen calls it, then `seed_bracket`.
- `seed_bracket(stage_id, entry_ids[])` (BAT-2): 4, 8, 16 or 32 approved entries in seed order; standard seeding; safe to repeat until the first battle starts. `swap_bracket_entries` swaps two first-round slots before the start.
- `start_battle`, `next_round`, `close_round`, `decide_battle`, `mark_no_show` (BAT-3, BAT-5, LIVE-1): host or organizer team. A walkover (no-show) advances the opponent.
- `submit_vote(battle_id, round, choice, client_id)` → `saved`, `duplicate`, `already` or `late`, never an error for a retry; when every judge has voted the round closes by itself: votes are revealed together, a side with more than half the rounds wins and advances, otherwise extension rounds follow up to `max_extensions` (default 3) and then the organizer picks (BAT-3, JDG-3, JDG-5). `battle_progress` shows how many judges have voted without showing choices.
- `submit_scores(entry_id, stage_id, scores jsonb, client_id)` (JDG-4); `set_penalty` (STG-1); `compute_stage_ranking(stage_id)` → weighted average, drop high/low, penalties, tie-break criterion then head judge, shared place when still level (STG-2, STG-3).
- `set_live_state(event_id, patch jsonb)` (LIVE-1); timed battles store `turn_ends_at` and `timer_ends_at` so every screen computes the countdown locally (BAT-7).
- `stage_queue(stage_id)` lists a stage's approved entries in running order with their queue status, for judges and the host (entries are private). `set_stage_status(stage_id, 'live'|'done')` opens or closes a solo stage or audition for judges; brackets open by themselves (JDG-4, AUD-1).
- `stage_progress(stage_id)` (LIVE-5): judges, judges finished, score sheets in and expected for a solo stage, as counts only; judges, host and the organizer team.
- `call_next_audition(stage_id)`, `mark_absent(entry_id)`, `reinstate_absent(entry_id)` (AUD-1).
- `submit_audition_decision(entry_id, stage_id, decision jsonb, client_id)` and `compute_audition_result(stage_id)` (AUD-2, AUD-4): pass or fail by majority with the head judge breaking a split, points averaged, running ranks averaged; the head judge breaks ties.

Scoring and bracket logic is also mirrored in `lib/scoring` and `lib/bracket` as pure TS with unit tests,
and the SQL versions are tested against the same fixtures.

## 5. Realtime

- Channel `event:{eventId}` (Postgres changes on `live_state`, `battles`, `votes` after reveal).
- Subscribers: judges, control, MC page, gate, battle screen. Public pages poll the cached route every 5 s.
- Votes are never broadcast before reveal (RLS blocks reading others' votes until battle status is `decided` or reveal flag set).

## 6. Offline design

- Judge app: on tap, write `{client_id, battle_id, round, choice}` to Dexie, update UI, then call `submit_vote`.
  A sync loop retries every 3 s and on `online` event. Server is idempotent on `client_id`.
- Gate: on open, download `{token_hash, entry name, category}` for the event to Dexie. Offline scans check the
  hash locally, store the check-in, and sync later. Conflicts (scanned on two phones) resolved by earliest time.
- Ticket wallet: QR and ticket details cached by the service worker.

## 7. QR tickets

- Token = base64url(HMAC-SHA256(`TICKET_SECRET`, ticket id)), made by a server action and shown in the QR as `${APP_URL}/t/<token>`. The wallet asks the server for it again whenever it needs to show the QR.
- DB stores only `sha256(token)`; the database never sees the token or the secret. The approving server action sends the hash to `approve_payment`. A screenshot of a valid ticket works once; the second scan shows
  "already checked in at HH:MM".

## 8. Storage buckets

| Bucket | Access | Content | Limits |
| --- | --- | --- | --- |
| payment-proofs | private; owner + event approvers via signed URL | screenshots | ≤ 300 KB after client compression, image only |
| avatars | public | profile photos | ≤ 200 KB, 512 px |
| banners | public | profile and crew banners | ≤ 400 KB, 1600 px |
| posters | public | event posters | ≤ 400 KB, 1200 px |

Scheduled job deletes payment proofs 90 days after the event ends.

## 9. Environments and deployment

- `local` (Supabase CLI in Docker), `staging` and `production` Supabase projects (free plan allows 2 active).
- Sites are deployed by GitHub Actions, not Cloudflare Workers Builds; PR branches get no preview URL.
  Full route and rules: [environments-and-releases.md](environments-and-releases.md).
- CI (on every PR and on `main`): typecheck, lint, format check, unit, SQL/RLS and e2e tests, generated types, Worker size.
- "Release to UAT" runs after CI passes on `main`: migrates the UAT (`staging`) database, then deploys its site.
- "Release to production" is started by hand with a version tag and needs an approval: backup, migrate, deploy.
- Daily GitHub Actions crons ping `/api/health` (which runs one DB query) so the free projects never pause, and back up the production database.

### Environment variables

| Name | Where | Secret |
| --- | --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | client + server | no |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | client + server | no (RLS protects) |
| SUPABASE_SERVICE_ROLE_KEY | server only | yes, never in client code |
| TICKET_SECRET | server only | yes; makes QR tokens from ticket ids. Set as a Cloudflare secret, never in the repo |
| BREVO_API_KEY, MAIL_FROM | server only | yes; send the ticket emails (Brevo web API, sender address). Cloudflare secrets. Without them mails wait in the queue |
| SENTRY_DSN | client + server | no |
| APP_URL | server | no (placeholder `https://battlekrew.<account>.workers.dev` until the domain is bought) |

## 10. Performance budget

- JS on first load of any mobile page ≤ 170 KB gzip; judge app route ≤ 120 KB.
- Server Worker bundle ≤ 3 MiB gzip (free plan limit); check `wrangler` output in CI.
- LCP < 2 s on a mid-range Android over 4G; INP < 100 ms on judge buttons.
- Images through Next Image or pre-sized uploads; fonts self-hosted, 2 families max.

### Local development data

`supabase/seed.sql` runs on `pnpm db:reset` only (never staging or production): one approved organizer,
two published events with categories, and invited staff. Log in with `organizer@`, `approver@`, `gate@`,
`judge@`, `dancer@` or `admin@battlekrew.test` (the super admin); the 6-digit code arrives in Mailpit (http://127.0.0.1:54324). SQL tests
delete the seed inside their own transaction so they start from an empty catalogue.

## 11. Open technical decisions

- Brevo vs Resend for SMTP (decide when the domain is bought).
- Serwist vs hand-written service worker (decide in week 1 based on Next 16 build compatibility).

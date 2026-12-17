# Environments and releases: UAT, production and how every change reaches them

Status: proposal for the product owner's approval, 2026-12-17. Go-live is 2026-12-26.
Until now only staging was set up (`docs/deploy.md`). This document is the full plan: three
environments, one route a change takes, database rules for after go-live, and a dated schedule.
"UAT" and "staging" are the same environment; from now on we call it **UAT**.

Items marked **(verify)** are things I could not check from here (they live in the Cloudflare,
GitHub or Supabase dashboards). They must be confirmed before we rely on them.

## 1. The three environments

|                                    | Local                                | UAT                                                                        | Production                                                    |
| ---------------------------------- | ------------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Who uses it                        | Developers                           | Product owner, client, testers                                             | Real organizers, dancers and judges                           |
| Database                           | Supabase in Docker (`pnpm db:start`) | Supabase project 1 (exists: ref `vdihogkepmfxrdbvpnjd`)                    | Supabase project 2 (**to create**)                            |
| Website                            | `pnpm dev`                           | Cloudflare Worker `battlekrew-uat` (**rename or add**)                     | Cloudflare Worker `battlekrew`                                |
| Address now                        | `localhost:3000`                     | `battlekrew-uat.<account>.workers.dev`                                     | `battlekrew.<account>.workers.dev`                            |
| Address after the domain is bought |                                      | `uat.<domain>`                                                             | `app.<domain>` (or the bare domain)                           |
| Data                               | `supabase/seed.sql`                  | Test events and test accounts. Testers use real inboxes. Never real money. | Real data only. The seed never runs here.                     |
| How code gets there                | You run it                           | Automatic when a pull request is merged to `main`                          | By hand, from a tag, after UAT sign-off and an approval click |
| How database changes get there     | `pnpm db:reset`                      | Automatic with the merge                                                   | By hand, after a backup, with an approval click               |

Free-plan note: Supabase Free allows 2 active projects. UAT and production use both, so there is
no spare project. Local development uses Docker, which is free. If we ever need a third place
(for example a load test), it must be a local stack.

## 2. How one change travels (the release route)

```
 your branch ──PR──> CI passes ──merge──> main ──auto──> UAT ──sign-off──> tag v1.N.0 ──approve──> PRODUCTION
   (local DB)       typecheck, lint,      (UAT DB migrated   client / owner    (backup, migrate DB,
                    unit, SQL, e2e,        then site built)   tests checklist    build site, smoke test)
                    bundle size
```

1. **Build** on a branch. Run everything locally against the local database.
2. **Pull request.** CI must be green: typecheck, lint, unit tests, SQL/RLS tests, browser tests,
   Worker size under 3 MiB, generated types up to date. The PR lists the requirement IDs and how
   it was tested on a phone.
3. **Merge to `main` = release to UAT.** The migrate workflow runs first, then the UAT site is
   built and deployed. Order matters: database first, site second.
4. **UAT test.** Use the checklist in section 7. The product owner replies "approved" on the
   release (a GitHub issue or the pull request). No approval, no production.
5. **Tag** the tested commit `v1.N.0` (hotfixes `v1.N.1`).
6. **Promote to production**, one workflow, in this order: take a backup, show the pending
   migrations, wait for the approver's click, migrate production, build and deploy the production
   site, run the health check. Then repeat the smoke test on production with a test event and
   delete it.
7. **If it goes wrong:** roll the site back (section 4). Fix the database forward with a new
   migration. Never edit an applied migration.

**Build once per environment, from the same commit.** `NEXT_PUBLIC_*` values (the Supabase address
and key) are written into the site when it is built, so a UAT build cannot be copied to
production. "Promote" means "build the same commit again with the production settings".

## 3. Rules for database changes after go-live

The database and the site never switch at the same second. For a short time the new database
serves the old site (UAT and production both). So:

1. **Every migration must work with the site that is currently live.** Add things; do not break
   things.
2. **Allowed in one release:** new tables, new columns that are optional or have a default, new
   functions, new policies, new indexes. Data fills (backfills) go inside the migration.
3. **Needs two releases (expand, then contract):** renaming or dropping a column or table,
   changing a column type, making an existing column required, removing a function the live site
   calls. Release 1 adds the new shape and the site starts using it. Release 2, at least a
   week later, removes the old shape.
4. **Test on copied UAT data** before production when a migration changes existing rows.
5. **Never edit an applied migration.** A mistake is fixed by a new migration.
6. **Every migration has SQL tests** (allowed role, other role, anonymous) and regenerated types,
   as already required by `.claude/rules/database.md`.

### Backups and restore (needed before real data exists)

- Supabase Free does not give us point-in-time recovery **(verify in the dashboard what backups
  Free includes)**. So the promote workflow takes its own dump before every production migration,
  and a nightly job does the same.
- Dumps contain phone numbers and payment details. They are stored encrypted, in a private place,
  and deleted after 30 days. The payment-proof images (Storage) are not in the dump; they are kept
  for 90 days after the event by design.
- **Restore drill before go-live:** restore a dump into a scratch local database and check that
  the app opens. A backup nobody has restored is not a backup.

## 4. Rolling back

| What broke                                   | How we recover                                                                                        | Time                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------- |
| The new site is broken, the database is fine | Cloudflare: Workers > the Worker > Deployments > roll back to the previous version                    | about 1 minute                        |
| A migration was wrong                        | Write a new migration that fixes it and release it as a hotfix. Do not undo by hand in the dashboard. | 30 to 60 minutes                      |
| Data was damaged or lost                     | Restore from the last dump into the project, tell organizers what was lost                            | hours; this is why the backup matters |

A site rollback is only safe because migrations are backward compatible (section 3, rule 1).

## 5. Settings that differ per environment

None of these may be shared between UAT and production. Secrets are never committed.

| Setting                                                                 | Where it is set                                | Notes                                                                                                |
| ----------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`             | Cloudflare build variables of each Worker      | Build time. Two different projects.                                                                  |
| `SUPABASE_SERVICE_ROLE_KEY`                                             | Cloudflare secret of each Worker               | Server only                                                                                          |
| `TICKET_SECRET`                                                         | Cloudflare secret of each Worker               | A different value in each. **Never change it once tickets exist**, or every issued QR stops working. |
| `APP_URL`                                                               | Worker variable                                | The address of that environment                                                                      |
| Login email (SMTP, templates, Site URL, redirect URLs)                  | Supabase dashboard of each project             | Real domain needed for production email                                                              |
| Google login redirect                                                   | Google Cloud console + Supabase                | One redirect address per environment                                                                 |
| `SENTRY_DSN`                                                            | Worker variable                                | Two Sentry projects so UAT noise never hides production errors                                       |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` | GitHub Environments `staging` and `production` | `production` has a required reviewer                                                                 |
| Keep-alive address                                                      | GitHub repository variables                    | One for UAT and one for production (the workflow pings only one today)                               |

## 6. Who does what

| Role          | Person              | Decides or does                                                                              |
| ------------- | ------------------- | -------------------------------------------------------------------------------------------- |
| Product owner | you                 | Approves UAT sign-off and each production release. Is the required reviewer on `production`. |
| Developer     | Claude and the team | Builds, writes tests, merges to `main` (UAT), prepares the tag and release notes             |
| Client        | event organizer     | Tests on UAT with the checklist and says "OK" or lists problems                              |

**Release rhythm after go-live:** one planned production release a week, small and tagged.
**Freeze:** no production release from 24 hours before an event until it ends. Only a hotfix that
fixes a live problem, approved by the product owner by name.

## 7. UAT test checklist for every release

The existing `release-check` skill, written out. Run on a real phone and on a laptop.

1. Log in with an email code. Log in with Google.
2. Create an event with a ticket window and an event window (new). Publish it.
3. Dancer registers, pays by UPI screenshot, organizer approves, ticket opens offline.
4. Before the window opens the event shows "Tickets open on ...". After it closes, "Ticket sales
   closed". Inside the window the Buy ticket button works.
5. Gate scan, including once with the phone offline.
6. Start the event. Judge joins with the code and votes one battle. Control screen runs a round.
   Battle screen reveals. End the event.
7. Anything changed in this release, using its requirement IDs.
8. Supabase usage under 70 percent of each free limit (database, storage, egress).

## 8. Schedule to go-live

| When           | What                                                                                                                                | Who            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Dec 17 (today) | This plan. Ticket window and Start event built and tested locally.                                                                  | Claude         |
| Dec 18         | Create the production Supabase project and the second Worker (steps in section 9). Rename the UAT Worker.                           | Product owner  |
| Dec 18         | Repository side: `wrangler` settings for two Workers, promote workflow, backup workflow, keep-alive for both.                       | Claude         |
| Dec 19         | **First real release through the route:** the ticket-window release goes merge, then UAT. Roll it back once on purpose to rehearse. | Both           |
| Dec 20 to 21   | Client tests on UAT: the "event today" flow (section 7). Fix list.                                                                  | Client, Claude |
| Dec 22 to 24   | Dry run from the PRD launch acceptance test on UAT.                                                                                 | Both           |
| Dec 23         | Production rehearsal: empty production, deploy, smoke test, delete the test event. Restore drill.                                   | Both           |
| Dec 24         | Final UAT sign-off. Tag `v1.0.0`.                                                                                                   | Product owner  |
| Dec 25         | Code freeze. Hotfixes only.                                                                                                         |                |
| Dec 26         | Promote `v1.0.0` to production, smoke test, go live. Event-day freeze.                                                              | Both           |

This is tight. The two things that can slip are the domain (needed for production email) and the
client's availability on Dec 20 to 21. If the domain is not bought by Dec 22, production runs on
the `workers.dev` address and the login email goes out through Gmail SMTP, which has daily limits
that are too low for a real event. That is a launch risk, not a detail.

## 9. What has to be set up by hand (accounts only the owner can open)

1. **Supabase:** create project 2 for production (same region as UAT). Save its database password
   in a password manager. Copy its project ref, URL and keys.
2. **Cloudflare:** create the second Worker. Connect GitHub. UAT Worker builds from `main`;
   production Worker builds from the branch `production` **(verify that Workers Builds lets each
   Worker have its own branch and its own build variables)**.
3. **GitHub:** Environments `staging` and `production` each with the three Supabase values.
   `production` requires your approval. Branch protection on `main`: pull request and green CI
   before merge.
4. **Supabase login email:** repeat the SMTP and email template setup from `docs/deploy.md`
   section 4 on project 2.
5. **Cloudflare secrets:** `TICKET_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` on each Worker, with
   different values.

## 10. What I will build in the repository once you approve

- `wrangler.jsonc` with two Workers (`battlekrew-uat`, `battlekrew`) and their own `APP_URL`
  **(verify the exact deploy command with `opennextjs-cloudflare` on UAT first)**.
- Workflow "Release to production": backup, dry-run, approval, migrate, deploy, health check.
- Workflow "Nightly backup" with encrypted dumps and 30-day cleanup.
- Keep-alive for both environments.
- `docs/deploy.md` updated to point here; the `release-check` skill updated with section 7.

## 11. Decisions I need from you

1. **Production on Supabase Free or Pro?** Free has no automatic backups and pauses after a week
   without activity (the keep-alive job prevents the pause). For a paid client event I recommend
   Pro for production only (about USD 25 a month) once the client is paying. UAT stays Free. Your
   earlier rule was "no paid services", so this is your call, not mine.
2. **Domain:** buy it now? It decides production email and the final addresses.
3. **Who is the approver** besides you if you are unreachable on event day?
4. **Release day:** is one planned release a week acceptable to the client?

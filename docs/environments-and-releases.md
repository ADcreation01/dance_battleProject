# Environments and releases: UAT, production and how every change reaches them

Status: approved by the product owner, 2026-12-17. The repository side is built; the owner's account steps (section 9) are open. Go-live is 2026-12-26.
Until now only staging was set up (`docs/deploy.md`). This document is the full plan: three
environments, one route a change takes, database rules for after go-live, and a dated schedule.
"UAT" and "staging" are the same environment; from now on we call it **UAT**.

Items marked **(verify)** are things I could not check from here (they live in the Cloudflare,
GitHub or Supabase dashboards). They must be confirmed before we rely on them.

## 1. The three environments

|                                    | Local                                | UAT                                                                        | Production                                                  |
| ---------------------------------- | ------------------------------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Who uses it                        | Developers                           | Product owner, client, testers                                             | Real organizers, dancers and judges                         |
| Database                           | Supabase in Docker (`pnpm db:start`) | Supabase project 1 (exists: ref `vdihogkepmfxrdbvpnjd`)                    | Supabase project 2 (**to create**)                          |
| Website                            | `pnpm dev`                           | Cloudflare Worker `battlekrew` (exists; kept as it is, see below)          | Cloudflare Worker `battlekrew-prod` (**to create**)         |
| Address now                        | `localhost:3000`                     | `battlekrew.battlekrew.workers.dev`                                        | `battlekrew-prod.battlekrew.workers.dev`                    |
| Address after the domain is bought |                                      | `uat.<domain>`                                                             | `app.<domain>` (or the bare domain)                         |
| Data                               | `supabase/seed.sql`                  | Test events and test accounts. Testers use real inboxes. Never real money. | Real data only. The seed never runs here.                   |
| How code gets there                | You run it                           | Automatic after CI passes on `main` (workflow "Release to UAT")            | From a tag, after UAT sign-off and an approval click        |
| How database changes get there     | `pnpm db:reset`                      | Automatic, before the site, in the same workflow                           | In the production workflow, after a backup and the approval |

The UAT Worker keeps its current name. Renaming a Worker changes its address and drops its secrets
(including `TICKET_SECRET`), which gains nothing, so production is the new Worker. Both live in one
`wrangler.jsonc`: the top level is UAT, `env.production` is production (`--env production`).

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
3. **Merge to `main` = release to UAT.** When CI has passed for the merged commit, the workflow
   "Release to UAT" runs: it migrates the UAT database, then builds and deploys the UAT site, then
   checks `/api/health`. Order matters: database first, site second. A commit that is no longer the
   tip of `main`, or whose CI failed, is not released.
4. **UAT test.** Use the checklist in section 7. The product owner replies "approved" on the
   release (a GitHub issue or the pull request). No approval, no production.
5. **Tag** the tested commit `v1.N.0` (hotfixes `v1.N.1`).
6. **Promote to production:** Actions > "Release to production" > Run workflow > type the tag. The
   first job checks the tag (it is a `vN.N.N` tag, on `main`, with green CI) and shows the approver
   the commit, the previous release, the migration files and the commit list. The approver clicks
   Approve (GitHub Environment `production`). Then, in this order: take an encrypted backup (if it
   fails nothing else runs), show the pending migrations, migrate production, build and deploy the
   production site, run the health check. Then repeat the smoke test on production with a test
   event and delete it.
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
  the app opens. A backup nobody has restored is not a backup. Steps: download the artifact from
  the workflow run (Actions > the run > Artifacts; it is a `.tar.gz.gpg` file), then on a private
  computer decrypt it with `gpg -d <file> | tar -xz` (it asks for `BACKUP_PASSPHRASE`), start a
  scratch local database (`pnpm db:start`), load `schema.sql`, `auth-data.sql` and `data.sql` with
  `psql` in that order, and open the app against it. Write down any step that needed fixing here.
  Delete the plain files afterwards; they hold phone numbers and payment details.

## 4. Rolling back

| What broke                                   | How we recover                                                                                        | Time                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------- |
| The new site is broken, the database is fine | Cloudflare: Workers > the Worker > Deployments > roll back to the previous version                    | about 1 minute                        |
| A migration was wrong                        | Write a new migration that fixes it and release it as a hotfix. Do not undo by hand in the dashboard. | 30 to 60 minutes                      |
| Data was damaged or lost                     | Restore from the last dump into the project, tell organizers what was lost                            | hours; this is why the backup matters |

A site rollback is only safe because migrations are backward compatible (section 3, rule 1).

### Site rollback: how, and what the rehearsal showed

Rehearsed on UAT on 2026-12-18: back to an older version and forward again, each in about 6 seconds,
`/api/health` and `/events` stayed up the whole time.

1. List the versions: `pnpm exec wrangler deployments list` (add `--env production` for production).
   Each entry has a version id and a time. Or use Cloudflare > Workers > the Worker > Deployments.
2. Pick the target. It must be a version that (a) was healthy, (b) is built for this environment's own
   database, and (c) is newer than the last "Secret Change" entry. See the pitfalls below.
3. Roll back: `pnpm exec wrangler rollback <version-id> --message "why"` (add `--env production`). Or click
   "Rollback" on that version in the Cloudflare dashboard.
4. Check `<APP_URL>/api/health` and `/events`.
5. Roll forward the same way (target the newest good version) once a fix is released.

Pitfalls found in the rehearsal:

- Secrets belong to a version. Setting or changing a secret creates a new version. Rolling back to a version
  older than that change brings the old secret values back, so production would have no `TICKET_SECRET` and
  could not issue tickets. Never roll back past a "Secret Change" entry.
- The site's database address is baked in when it is built. A version built with the wrong environment's
  values talks to the wrong database. On 2026-12-18 two UAT versions pointed at the production project.
  Do not roll back to those. Check a candidate before use: the Supabase address in its page scripts must
  be this environment's project.
- A site rollback does not undo migrations. Use it only while the older site still works with the current
  database.
- Production releases normally go through the "Release to production" workflow. A rollback is the one
  emergency step done by hand; tell the product owner when you do it.

## 5. Settings that differ per environment

None of these may be shared between UAT and production. Secrets are never committed.

| Setting                                                                 | Where it is set                                          | Notes                                                                                                |
| ----------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`             | Cloudflare build variables of each Worker                | Build time. Two different projects.                                                                  |
| `SUPABASE_SERVICE_ROLE_KEY`                                             | Cloudflare secret of each Worker                         | Server only. Used by the ticket email timer.                                                         |
| `BREVO_API_KEY`, `MAIL_FROM`                                            | Cloudflare secrets of each Worker                        | Ticket emails. Until set, mails wait in the queue.                                                   |
| `TICKET_SECRET`                                                         | Cloudflare secret of each Worker                         | A different value in each. **Never change it once tickets exist**, or every issued QR stops working. |
| `APP_URL`                                                               | Worker variable                                          | The address of that environment                                                                      |
| Login email (SMTP, templates, Site URL, redirect URLs)                  | Supabase dashboard of each project                       | Real domain needed for production email                                                              |
| Google login redirect                                                   | Google Cloud console + Supabase                          | One redirect address per environment                                                                 |
| `SENTRY_DSN`                                                            | Worker variable                                          | Two Sentry projects so UAT noise never hides production errors                                       |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` | GitHub Environments `staging` and `production`           | `production` has a required reviewer. A token is limited to one Supabase project.                    |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`                         | GitHub Environments `staging` and `production`           | The token may only edit Workers. In `production` it can be used only after the approval.             |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`  | GitHub Environment variables (not secrets)               | What the workflow builds the site with. `APP_URL` must equal `vars.APP_URL` in `wrangler.jsonc`.     |
| `BACKUP_PASSPHRASE`                                                     | GitHub Environments `production` and `production-backup` | Encrypts every dump. Keep a copy in the password manager; without it a backup cannot be opened.      |
| Backup environment `production-backup`                                  | GitHub Environment, no required reviewer                 | Nightly job only. Its own token (limited to the production project), password, ref and passphrase.   |
| Keep-alive addresses                                                    | GitHub repository variables                              | `APP_URL` (UAT) and `PRODUCTION_APP_URL`. The workflow pings both daily.                             |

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

| When           | What                                                                                                                                                                                         | Who            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Dec 17 (today) | This plan. Ticket window and Start event built and tested locally.                                                                                                                           | Claude         |
| Dec 18         | Do steps 1 to 4 and 6 of section 9 (production Supabase project, tokens, GitHub environments, Cloudflare token, login email).                                                                | Product owner  |
| Dec 17         | Repository side built: two-Worker `wrangler`, UAT and production release workflows, nightly backup, keep-alive for both.                                                                     | Claude         |
| Dec 19         | Migrate the empty production database through the production workflow (harmless, finds problems early). Roll the site back once on purpose. Then set the Worker secrets (section 9, step 5). | Both           |
| Dec 20 to 21   | Client tests on UAT: the "event today" flow (section 7). Fix list.                                                                                                                           | Client, Claude |
| Dec 22 to 24   | Dry run from the PRD launch acceptance test on UAT.                                                                                                                                          | Both           |
| Dec 23         | Production rehearsal: empty production, deploy, smoke test, delete the test event. Restore drill.                                                                                            | Both           |
| Dec 24         | Final UAT sign-off. Tag `v1.0.0`.                                                                                                                                                            | Product owner  |
| Dec 25         | Code freeze. Hotfixes only.                                                                                                                                                                  |                |
| Dec 26         | Promote `v1.0.0` to production, smoke test, go live. Event-day freeze.                                                                                                                       | Both           |

This is tight. The two things that can slip are the domain (needed for production email) and the
client's availability on Dec 20 to 21. If the domain is not bought by Dec 22, production runs on
the `workers.dev` address and the login email goes out through Gmail SMTP, which has daily limits
that are too low for a real event. That is a launch risk, not a detail.

## 9. What has to be set up by hand (accounts only the owner can open)

Do these in order. Each secret goes straight into GitHub or Cloudflare; never paste one in chat.

1. **Supabase:** create project 2 for production, same region as UAT. Save its database password in
   a password manager. Note the project ref (the code in the project URL) and, under Project
   Settings > API, the URL and the **anon** key (public). Never copy the service role key anywhere
   but the Worker secret in step 5.
2. **Supabase tokens:** two new access tokens, each limited to the production project only:
   one for releases (`github-actions-production`) and one for the nightly backup
   (`github-actions-backup`, database read access only if the page offers it).
3. **GitHub, Settings > Environments:**
   - `production`: required reviewer = you. Secrets `SUPABASE_ACCESS_TOKEN` (release token),
     `SUPABASE_DB_PASSWORD`, `BACKUP_PASSPHRASE` (a long random phrase, also saved in the password
     manager), `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Variables `SUPABASE_PROJECT_REF`,
     `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`
     (`https://battlekrew-prod.battlekrew.workers.dev` until the domain is bought).
   - `production-backup`: **no** required reviewer. Secrets `SUPABASE_ACCESS_TOKEN` (backup token),
     `SUPABASE_DB_PASSWORD`, `BACKUP_PASSPHRASE` (the same phrase). Variable `SUPABASE_PROJECT_REF`.
   - `staging` (exists): add secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and variables
     `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`
     (`https://battlekrew.battlekrew.workers.dev`), the UAT values.
   - Settings > Secrets and variables > Actions > Variables: add `PRODUCTION_APP_URL` (the same
     address as production `APP_URL`).
   - Settings > Branches: a rule for `main` that requires a pull request and the CI checks.
4. **Cloudflare:** My Profile > API Tokens > create a token from the "Edit Cloudflare Workers"
   template. The account id is on the Workers overview page. The production Worker is created by
   its first deploy; do not create it by hand.
5. **Cloudflare Worker secrets, once, after the first production deploy:** from your own terminal,
   `pnpm exec wrangler secret put TICKET_SECRET --env production` (32+ random characters, different
   from UAT; never change it after tickets exist) and the same for `SUPABASE_SERVICE_ROLE_KEY`, which the
   ticket email timer needs. Then the ticket email secrets `BREVO_API_KEY` and `MAIL_FROM` (`docs/deploy.md`
   section 7).
6. **Supabase login email on project 2:** repeat the SMTP and email template setup from
   `docs/deploy.md` section 4. Set the Site URL and redirect URL to the production address.
7. **First super admin:** after the first release, the SQL in `docs/deploy.md` section 5, in the
   production SQL editor.

## 10. What is built in the repository

| File                                       | What it does                                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `wrangler.jsonc`                           | Two Workers: top level = UAT `battlekrew`; `env.production` = `battlekrew-prod` with its own `APP_URL`. |
| `.github/workflows/release-uat.yml`        | After CI passes on `main`: migrate UAT, then build, deploy and health-check the UAT site.               |
| `.github/workflows/release-production.yml` | By tag, with approval: check tag, backup, migrate, build, deploy, health check.                         |
| `.github/workflows/nightly-backup.yml`     | Nightly encrypted production dump, kept 30 days. Skips with a warning until its environment exists.     |
| `.github/workflows/keep-alive.yml`         | Daily `/api/health` for UAT and production.                                                             |
| `.github/workflows/migrate.yml`            | Manual re-run of a migration for UAT, or an emergency one for production. No longer runs on push.       |
| `scripts/check-bundle-size.mjs`            | Also takes `--env production`, so the release checks the production configuration.                      |

Until the Cloudflare secrets exist in `staging`, "Release to UAT" still migrates the database but
skips the site with a warning, so the site is then deployed by hand as before.

## 11. Decisions I need from you

1. **Production on Supabase Free or Pro?** Free has no automatic backups and pauses after a week
   without activity (the keep-alive job prevents the pause). For a paid client event I recommend
   Pro for production only (about USD 25 a month) once the client is paying. UAT stays Free. Your
   earlier rule was "no paid services", so this is your call, not mine.
2. **Domain:** buy it now? It decides production email and the final addresses.
3. **Who is the approver** besides you if you are unreachable on event day?
4. **Release day:** is one planned release a week acceptable to the client?

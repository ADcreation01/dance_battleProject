# Deploy setup (staging first)

Nothing reaches a hosted database or Cloudflare except through GitHub. The workflows are in
`.github/workflows`. Do these once, in order.

> This page sets up the first (staging) environment. How **UAT and production** are kept apart, and how
> every later release moves from UAT to production (database first, then the site, with backups and a
> rollback), is in [environments-and-releases.md](environments-and-releases.md).

## 1. GitHub

1. Create an empty private repository on github.com and add it as `origin`.
2. Make the first commit and push `main`.
3. Settings > Environments: create `staging` and `production`. On `production`, add yourself as a
   required reviewer.
4. In each environment add:
   - secret `SUPABASE_ACCESS_TOKEN`: a personal access token (Supabase dashboard > Account > Access Tokens)
   - secret `SUPABASE_DB_PASSWORD`: that project's database password
   - variable `SUPABASE_PROJECT_REF`: the project reference (staging: `vdihogkepmfxrdbvpnjd`)
5. Settings > Secrets and variables > Actions > Variables: add `APP_URL` (the app's address, no trailing slash).

## 2. Database

When CI passes on `main`, the workflow "Release to UAT" migrates the staging database, then deploys the
site. Production is released with the workflow "Release to production" (by tag, with a backup and an
approval). Both are described in [environments-and-releases.md](environments-and-releases.md).
Staging starts empty: `supabase/seed.sql` is for local development only.

## 3. Cloudflare

The site is deployed by the GitHub workflows (not by Cloudflare Workers Builds), so each environment
can have its own build values and the production release can wait for an approval. In Cloudflare:

- My Profile > API Tokens > create a token from the "Edit Cloudflare Workers" template. Add it with
  your account id as the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in each GitHub
  environment.
- In the GitHub environment add the variables `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `APP_URL`. `NEXT_PUBLIC_*` values are read while building.
- Worker secret, set once from your own terminal: `pnpm exec wrangler secret put TICKET_SECRET`
  (32 or more random characters; never change it after tickets exist). Add `--env production` for
  the production Worker.
- `SENTRY_DSN` is a Worker variable, added when Sentry is set up.

## 4. Login email (needed before anyone can log in)

Supabase's built-in mailer only delivers to the project team, and new free projects cannot edit its
email templates. So set up your own SMTP. Before the domain is bought, Gmail with an app password
works for staging; move to Brevo or Resend with the domain for production.

In the Supabase dashboard, under Authentication:

- SMTP settings: `smtp.gmail.com`, port `465`, the Gmail address as user and sender, the app password.
- Email templates "Confirm signup" and "Magic Link": subject `Your Battlekrew code`, body from
  `supabase/templates/login-code.html`.
- Email provider: OTP length `6`, expiry `3600` seconds.
- URL configuration: Site URL is the app's address.

## 5. First super admin and organizer

Log in to the app once as battlekrew@gmail.com, then run this in the SQL editor. That account is the
only super admin and holds no other role (the database refuses a second admin, or an admin who is also an
organizer or artist):

```sql
insert into public.user_roles (user_id, role)
select id, 'super_admin' from auth.users where email = 'battlekrew@gmail.com'
on conflict do nothing;
```

Organizers apply in the app (ORG-1): log in, open "Become an organizer" and send the form. Approve
it on the admin screen.

## 6. After the first deploy

Run the release-check smoke test on a real phone.

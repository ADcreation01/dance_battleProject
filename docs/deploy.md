# Deploy setup (staging first)

Nothing reaches a hosted database or Cloudflare except through GitHub. The workflows are in
`.github/workflows`. Do these once, in order.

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

Migrations run on their own when a change to `supabase/migrations` lands on `main` (staging).
Production: Actions > Migrate database > Run workflow > production, then approve.
Staging starts empty: `supabase/seed.sql` is for local development only.

## 3. Cloudflare

Workers & Pages > Create > connect the GitHub repository (Workers Builds).

- Build command: `pnpm build:cf`
- Deploy command: `pnpm exec opennextjs-cloudflare deploy`
- Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`, `SENTRY_DSN` (when Sentry is set up)
- Secrets: `TICKET_SECRET` (32 or more random characters; never change it after tickets exist)

`NEXT_PUBLIC_*` values are read while building, so set them as build variables too.

## 4. After the first deploy

Run the release-check smoke test on a real phone. Email OTP login needs the real domain and an SMTP
provider (Brevo or Resend). Until then Supabase's built-in mailer sends only 2 emails an hour, so
staging login is barely usable.

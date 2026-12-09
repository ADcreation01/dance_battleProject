---
paths:
  - "**/*"
---
# Security and privacy rules

- `SUPABASE_SERVICE_ROLE_KEY` is used only in server actions/route handlers under `app/**/actions.ts` or
  `lib/supabase/admin.ts`, never imported by a client component.
- Validate every server action input with Zod. Re-check the user's role server-side; never trust a role sent by the client.
- Phone numbers, emails, bank details and payment proofs are never returned by public queries.
- Payment proofs are read only through short-lived signed URLs (≤ 5 minutes).
- QR: store only `sha256(token)`; never log raw tokens.
- Rate limits: OTP per Supabase settings; uploads limited to images ≤ 300 KB after compression.
- Do not log personal data to Sentry; scrub emails and phone numbers.
- Never commit `.env*` files or keys. Never weaken an RLS policy to make a test pass.

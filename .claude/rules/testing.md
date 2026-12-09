---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "e2e/**"
  - "supabase/tests/**"
---
# Testing rules

- Name tests with the requirement ID: `describe("PAY-2 approval queue", ...)`.
- Unit (Vitest): scoring, bracket seeding/advancement, 7-to-smoke, tie-breaks, offline queue, validation schemas.
- SQL/RLS tests: every policy and security-definer function; allowed role, other role, anonymous.
- E2E (Playwright): run in a 360×800 mobile project and a desktop project. Critical paths:
  register → upload proof → approve → ticket → scan; judge vote with network offline then online;
  bracket Top 8 to champion; solo stage scoring with drop high/low.
- Never skip, delete or loosen a failing test to get green; fix the cause or ask.
- Re-run only failing tests while fixing; run the full suite before opening a PR.

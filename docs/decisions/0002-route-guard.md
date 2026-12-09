# 0002: Role guard in the browser, security in the database

Date: 2026-12-09. Status: proposed, waiting for the product owner's OK.

## Decision

Private screens are wrapped in `<RequireAccess>`, which runs in the browser. It decides what a
person sees: "log in", "no access" or the screen. No middleware or `proxy.ts`.

It is not the security boundary. From step 4, row level security and `security definer` functions
decide what data can be read or changed.

## Why

- The Cloudflare free plan gives each request little CPU time. A session check on every page
  request would spend it.
- The judge and gate screens must open with no network. A server check cannot run then.

## Rules that follow

- A page under `app/` that is not public needs `<RequireAccess>` in the page or a layout above it.
  `lib/auth/routes.test.ts` fails if one is missing.
- A private page must not put private data into its server-rendered HTML. The guard only hides
  what is already in the response, so private data is read in the browser (under RLS) or on the
  server after it has checked the user.

## Until step 4

Sign-in is a sample account picker stored in the browser (`lib/auth/session.ts`). Anyone can pick
any account. The picker and `/preview` must be removed before go-live.

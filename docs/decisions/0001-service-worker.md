# 0001: Hand-written service worker

Date: 2026-12-09. Status: proposed, waiting for the product owner's OK.

## Decision

Use a small hand-written service worker (`public/sw.js`), not Serwist.

## Why

- Next.js 16 builds with Turbopack. Serwist needs an extra adapter package for it.
- Phase 1 needs little from the worker: an offline page, cached build files, and later the judge,
  gate and ticket wallet screens. Offline data lives in Dexie, not in the worker.
- No build plugin means one less thing that can break the Cloudflare build.

## What it does now

- Page loads go to the network. If that fails, the offline page is shown.
- Build files and icons are cached on first use.
- Pages are not cached, so private screens never stay on a shared phone.
- A new version takes over only after the app is closed.

## Still to do

The judge, gate and ticket screens must open with no network. Add that when those screens are built.

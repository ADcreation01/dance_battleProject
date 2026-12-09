---
name: judge-perf-check
description: Verify the judge app, run-of-show control, battle screen and gate scanner meet speed and offline targets before merging changes to them.
---
# Judge and live-screen performance check

Run before merging any change under app/judge, app/control, app/screen, app/gate, components/judge,
components/stage or lib/offline.

1. Build with `pnpm build` and record route JS sizes: judge ≤ 120 KB gzip, other mobile routes ≤ 170 KB.
2. Run `pnpm preview` and check the Worker bundle is ≤ 3 MiB gzip in the wrangler output.
3. Run `pnpm test:e2e --grep "JDG|LIVE|TIX-2"` which must cover:
   - vote tap shows pressed state < 100 ms (Playwright trace),
   - vote with network offline, then online: vote synced once (idempotent),
   - 3 judges vote → reveal on battle screen < 1 s after last vote,
   - gate scan offline → green; same ticket again → "already checked in".
4. Lighthouse mobile on the judge route: performance ≥ 90.
5. Report the numbers in the PR. If any target fails, fix before merge; do not raise the budget without the product owner.

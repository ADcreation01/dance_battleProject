---
paths:
  - "app/judge/**"
  - "app/control/**"
  - "app/screen/**"
  - "app/gate/**"
  - "components/judge/**"
  - "components/stage/**"
  - "lib/offline/**"
---
# Judge app, control, battle screen and gate rules

These screens run live in front of a crowd. Speed and reliability beat features.

- One screen, no navigation: the judge view renders from `live_state` (waiting, battle, score, results).
- Vote flow: tap → haptic + visual state < 100 ms → write to Dexie → call `submit_vote` → mark synced.
  Never await the network before updating the UI.
- No confirm dialogs. Use a 3 s undo bar, then lock.
- Votes from other judges are never shown before reveal.
- Show a sync dot: green = synced, amber = queued. Retry every 3 s and on `online`.
- Keep the screen awake with the Wake Lock API while the judge app or gate scanner is open.
- Judge route JS ≤ 120 KB gzip. No heavy libraries (charts, date pickers, rich text) on these routes.
- Battle screen: no login, public data only, 1920×1080 layout, auto-reconnect, shows last known state if offline.
- Gate scanner: full-screen green/red result with name, category and time; sound + vibration; offline list check.
- Run `judge-perf-check` skill before merging changes here.

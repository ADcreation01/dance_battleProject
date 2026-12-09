---
paths:
  - "app/**/*.tsx"
  - "components/**/*.tsx"
  - "app/**/*.css"
  - "tailwind.config.*"
---
# Frontend rules

## Stage Night theme (tokens only)
- Use semantic Tailwind tokens, never raw hex: `bg-background`, `bg-surface`, `bg-surface-raised`,
  `text-foreground`, `text-muted`, `primary` (deep purple), `secondary` (dark emerald), `gold` (champions,
  verified, podium only), `side-a` (purple) and `side-b` (green) for battle sides, `success`, `warning`, `danger`.
- Two palettes ship as CSS variable sets: `amethyst` (purple leads) and `emerald` (green leads). The final
  choice comes from Figma; code must work with either by switching the variable set.
- Dark is default. A light set exists for organizer desktop pages only.
- Display font (condensed, bold) for names, scores, headlines; Inter for body. Self-hosted, `font-display: swap`.

## Layout and interaction
- Build at 360 px width first, then `sm`, `md`, `lg`. Bottom tab bar on mobile, side nav at `lg` for organizer/admin.
- Tap targets ≥ 44 px. Primary action reachable by thumb (lower half of the screen).
- Every async action shows feedback within 100 ms (optimistic UI, pressed state, haptic via `navigator.vibrate` where supported).
- No browser `alert/confirm/prompt`. Destructive actions use an undo toast or a shadcn `AlertDialog` (organizer/admin only, never in the judge app).
- Empty, loading (skeleton) and error states are required for every list and page.

## Motion
- Framer Motion only. Durations 150–300 ms for UI, up to 1.2 s for show moments (VS intro, reveal, champion).
- Wrap all motion in `useReducedMotion()`; reduced motion = fade only.

## Components
- Prefer shadcn/ui primitives in `components/ui`. Stage visuals (bracket, podium, VS card, judge card, journey path) live in `components/stage`.
- Server components by default; `"use client"` only for interaction, realtime or offline code.
- Images: `next/image` with explicit sizes; posters and banners lazy-load below the fold.

## Accessibility
- WCAG AA contrast on all text, including on purple/green surfaces.
- All icons that act as buttons have `aria-label`. Live regions announce judge reveals and check-in results.

---
name: ui-screen
description: Build a screen or component from the Figma design in the Stage Night theme, mobile first, with loading, empty and error states.
---
# Build a UI screen

1. Open the Figma frame for the screen (links in CLAUDE.md once designs are signed off). Note spacing, type
   scale and tokens; map colours to Stage Night tokens, never raw hex.
2. Start at 360 px. Server component by default; split interactive parts into small client components.
3. Reuse `components/ui` (shadcn) and `components/stage`. Create a new shared component only if used twice.
4. Add loading (skeleton), empty and error states. Errors say what to do next.
5. Motion with Framer Motion, wrapped in `useReducedMotion()`.
6. Check: tap targets ≥ 44 px, AA contrast, keyboard focus visible on desktop, `aria-label` on icon buttons.
7. Verify in Playwright mobile and desktop projects; attach screenshots to the PR.

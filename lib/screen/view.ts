// LIVE-2, LIVE-3: which picture the projector shows. It follows the organizer's run of show; a
// laptop operator can pin the bracket view with the B key without changing what judges see.
import type { Screen } from "@/lib/judge/live-state";

export type ProjectorView = "waiting" | "battle" | "timed" | "audition" | "champion";

/** Solo stage scores stay private until published, so that screen shows the waiting card. */
export function projectorView(screen: Screen, pinned: ProjectorView | null): ProjectorView {
  if (pinned) return pinned;
  switch (screen) {
    case "battle":
      return "battle";
    case "timed":
      return "timed";
    case "audition":
      return "audition";
    default:
      return "waiting";
  }
}

export const viewLabels: Record<ProjectorView, string> = {
  waiting: "Waiting",
  battle: "Battle",
  timed: "Timed",
  audition: "Audition",
  champion: "Bracket",
};

/** Keys on the laptop: 1 to 5 pin a view, 0 or Escape follows the run of show again. */
export const viewKeys: Record<string, ProjectorView | null> = {
  "1": "battle",
  "2": "timed",
  "3": "audition",
  "4": "champion",
  "5": "waiting",
  "0": null,
  Escape: null,
};

/**
 * LIVE-2: what the ring on the projector shows during a bracket battle. The clock counts while the
 * round is open; once the votes are revealed, or when no clock was started, the ring just says VS
 * (null). A paused clock keeps the seconds it was paused at.
 */
export function roundClockLeft(input: {
  open: boolean;
  started: boolean;
  revealed: boolean;
  pausedLeft: number | null;
  counted: number | null;
}): number | null {
  if (!input.open || !input.started || input.revealed) return null;
  return input.pausedLeft ?? input.counted ?? 0;
}

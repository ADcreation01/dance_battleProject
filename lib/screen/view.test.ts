import { describe, expect, it } from "vitest";
import { projectorView, roundClockLeft, viewKeys } from "./view";

describe("LIVE-2 the battle screen follows the run of show", () => {
  it("shows the picture for the mode the organizer set", () => {
    expect(projectorView("battle", null)).toBe("battle");
    expect(projectorView("timed", null)).toBe("timed");
    expect(projectorView("audition", null)).toBe("audition");
  });

  it("shows the waiting card for solo scoring and breaks, so no private score is shown", () => {
    expect(projectorView("score", null)).toBe("waiting");
    expect(projectorView("waiting", null)).toBe("waiting");
  });

  it("lets the operator pin a view and release it", () => {
    expect(projectorView("battle", "champion")).toBe("champion");
    expect(viewKeys["4"]).toBe("champion");
    expect(viewKeys["0"]).toBeNull();
    expect(projectorView("battle", viewKeys["0"] ?? null)).toBe("battle");
  });
});

describe("LIVE-2 the round clock on the battle screen", () => {
  const on = { open: true, started: true, revealed: false, pausedLeft: null, counted: 42 };

  it("counts down while the round is open", () => {
    expect(roundClockLeft(on)).toBe(42);
  });

  it("holds the seconds it was paused at", () => {
    expect(roundClockLeft({ ...on, pausedLeft: 17, counted: null })).toBe(17);
  });

  it("says VS when no clock was started, the round is closed or the votes are shown", () => {
    expect(roundClockLeft({ ...on, started: false, counted: null })).toBeNull();
    expect(roundClockLeft({ ...on, open: false })).toBeNull();
    expect(roundClockLeft({ ...on, revealed: true })).toBeNull();
  });

  it("shows zero when the clock has run out", () => {
    expect(roundClockLeft({ ...on, counted: null })).toBe(0);
  });
});

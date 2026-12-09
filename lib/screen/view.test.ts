import { describe, expect, it } from "vitest";
import { projectorView, viewKeys } from "./view";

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

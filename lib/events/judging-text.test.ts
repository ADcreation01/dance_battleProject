import { describe, expect, it } from "vitest";
import { explainJudging, prizeList } from "./judging-text";
import { templates } from "./templates";

const facts = (format: keyof typeof templates, extra = {}) => ({
  format,
  method: templates[format].method,
  rounds: templates[format].rounds,
  judges: templates[format].judges,
  criteria: templates[format].criteria,
  ...extra,
});

describe("EVT-2 how it is judged", () => {
  it("explains a battle vote with the panel, the rounds and what happens on a tie", () => {
    const text = explainJudging(facts("1v1")).join(" ");
    expect(text).toContain("3 judges sit on the panel.");
    expect(text).toContain("2 rounds");
    expect(text).toContain("more than half the rounds");
    expect(text).toContain("extra rounds");
  });

  it("names the criteria and drops high and low only with three or more judges", () => {
    const three = explainJudging(facts("solo_stage")).join(" ");
    expect(three).toContain("Technique, Musicality, Expression, Creativity, Presentation");
    expect(three).toContain("highest and the lowest");
    const two = explainJudging(facts("solo_stage", { judges: 2 })).join(" ");
    expect(two).not.toContain("highest and the lowest");
    expect(two).toContain("2 judges sit");
  });

  it("explains pass or fail for auditions", () => {
    const text = explainJudging(facts("audition")).join(" ");
    expect(text).toContain("pass or fail");
    expect(text).toContain("head judge breaks a split");
  });

  it("says plainly when nothing is judged, and says nothing for audience tickets", () => {
    expect(explainJudging(facts("workshop"))).toEqual([
      "This category is not judged. There is no winner to pick.",
    ]);
    expect(explainJudging(facts("audience"))).toEqual([]);
  });

  it("does not claim a panel when no judges are set", () => {
    expect(explainJudging(facts("1v1", { judges: 0 }))[0]).toBe(
      "The organizer sets the panel before the event.",
    );
  });
});

describe("EVT-2 winner prizes", () => {
  it("lists the filled-in prizes by place and skips blanks", () => {
    expect(prizeList(["₹10,000", "", "Trophy"])).toEqual([
      { place: "1st place", prize: "₹10,000" },
      { place: "3rd place", prize: "Trophy" },
    ]);
    expect(prizeList(["", "  ", ""])).toEqual([]);
    expect(prizeList([])).toEqual([]);
  });

  it("trims the text and ignores anything after third place", () => {
    expect(prizeList(["  Cash  ", "x", "y", "z"]).map((p) => p.prize)).toEqual(["Cash", "x", "y"]);
  });
});

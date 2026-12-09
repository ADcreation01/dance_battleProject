import { describe, expect, it } from "vitest";
import { sheetTotal, type Criterion } from "./total";

const solo: Criterion[] = [
  "Technique",
  "Musicality",
  "Expression",
  "Creativity",
  "Presentation",
].map((name) => ({ name, weight: 1, max: 10 }));

describe("JDG-4 score sheet total", () => {
  it("adds the chips tapped so far and says the sheet is not complete", () => {
    expect(sheetTotal([8, 7, null, null, null], solo)).toEqual({
      total: 15,
      max: 50,
      scored: 2,
      complete: false,
    });
  });

  it("is complete once every criterion has a score", () => {
    expect(sheetTotal([8, 7, 9, 6, 10], solo)).toMatchObject({ total: 40, complete: true });
  });

  it("applies the weight of each criterion", () => {
    const weighted: Criterion[] = [
      { name: "Technique", weight: 2, max: 10 },
      { name: "Musicality", weight: 1, max: 10 },
    ];
    expect(sheetTotal([5, 10], weighted)).toMatchObject({ total: 20, max: 30 });
  });

  it("is zero on an empty sheet", () => {
    expect(sheetTotal([null, null, null, null, null], solo)).toMatchObject({ total: 0, scored: 0 });
  });
});

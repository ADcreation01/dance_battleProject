import { describe, expect, it } from "vitest";
import type { Board, Flow } from "@/lib/mock/show";
import { championsFromBoard, championsFromFlow } from "./champions-rows";

const board = (names: string[]): Board => ({
  kind: "so-far",
  unit: "points",
  publish: "totals",
  rows: names.map((name, i) => ({ name, city: "", place: i + 1, score: 40 - i })),
});

const flow = (champion: string | undefined, final?: [string, string]): Flow => ({
  stages: [],
  champion: champion ? { note: "Champion", name: champion } : { note: "Decided on the day" },
  rounds: final
    ? [
        { name: "Semi", matches: [] },
        {
          name: "Final",
          matches: [{ a: { name: final[0], wins: 0 }, b: { name: final[1], wins: 1 } }],
        },
      ]
    : undefined,
});

describe("PUB-1 champions of a finished event", () => {
  it("shows nothing for a category whose results are not published", () => {
    expect(championsFromBoard("c", "Solo", null)).toBeNull();
    expect(championsFromBoard("c", "Solo", board([]))).toBeNull();
  });

  it("STG-4 takes the first three of a published ranking, with the unit", () => {
    const result = championsFromBoard("c", "Solo", board(["Raze", "Nova", "Kira", "Jett"]));
    expect(result?.unit).toBe("points");
    expect(result?.rows.map((r) => r.name)).toEqual(["Raze", "Nova", "Kira"]);
  });

  it("shows nothing for a bracket until the final is decided", () => {
    expect(championsFromFlow("c", "1v1", flow(undefined, ["Raze", "Nova"]))).toBeNull();
    expect(championsFromFlow("c", "1v1", null)).toBeNull();
  });

  it("BAT-3 gives the bracket champion first and the other finalist second", () => {
    const result = championsFromFlow("c", "1v1", flow("Nova", ["Raze", "Nova"]));
    expect(result?.rows.map((r) => [r.name, r.place])).toEqual([
      ["Nova", 1],
      ["Raze", 2],
    ]);
  });

  it("still names the champion when the final is not in the rounds", () => {
    expect(championsFromFlow("c", "1v1", flow("Nova"))?.rows).toEqual([
      { name: "Nova", city: "", place: 1 },
    ]);
  });
});

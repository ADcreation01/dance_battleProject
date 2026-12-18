import { describe, expect, it } from "vitest";
import {
  bracketSizesFor,
  defaultBracketSize,
  moveEntry,
  stageKindFor,
  toShowCategories,
  type ShowInput,
} from "./show-setup-rows";

describe("BAT-2 which bracket sizes the approved entries fill", () => {
  it("offers 4, 8, 16 and 32 only up to the number approved", () => {
    expect(bracketSizesFor(3)).toEqual([]);
    expect(bracketSizesFor(4)).toEqual([4]);
    expect(bracketSizesFor(11)).toEqual([4, 8]);
    expect(bracketSizesFor(40)).toEqual([4, 8, 16, 32]);
  });

  it("starts from the biggest bracket that is full, or none under four", () => {
    expect(defaultBracketSize(3)).toBeNull();
    expect(defaultBracketSize(9)).toBe(8);
    expect(defaultBracketSize(32)).toBe(32);
  });
});

describe("BAT-2 changing the seed order", () => {
  it("moves one entry a place up or down", () => {
    expect(moveEntry(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveEntry(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
  });

  it("leaves the order alone at the ends, and never changes the list it is given", () => {
    const list = ["a", "b", "c"];
    expect(moveEntry(list, 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveEntry(list, 2, 1)).toEqual(["a", "b", "c"]);
    expect(moveEntry(list, 0, 1)).not.toBe(list);
    expect(list).toEqual(["a", "b", "c"]);
  });
});

describe("STG-1 and AUD-1 which formats have a stage to set up", () => {
  it("follows the same mapping as the database function", () => {
    expect(stageKindFor("1v1")).toBe("bracket");
    expect(stageKindFor("crew")).toBe("bracket");
    expect(stageKindFor("solo_stage")).toBe("final");
    expect(stageKindFor("audition")).toBe("prelim");
    expect(stageKindFor("workshop")).toBeNull();
    expect(stageKindFor("audience")).toBeNull();
  });
});

const input = (over: Partial<ShowInput> = {}): ShowInput => ({
  categories: [
    { id: "c1", name: "1v1 Open", format: "1v1" },
    { id: "c2", name: "Solo", format: "solo_stage" },
    { id: "c3", name: "Workshop", format: "workshop" },
  ],
  stages: [],
  entries: [
    { id: "e2", category_id: "c1", entry_no: 2 },
    { id: "e1", category_id: "c1", entry_no: 1 },
  ],
  names: new Map([
    ["e1", "Raze"],
    ["e2", "Nova"],
  ]),
  battles: [],
  ...over,
});

describe("BAT-2 the setup list of a finished registration", () => {
  it("lists categories that have a stage, leaves out workshops, and orders entries by registration", () => {
    const rows = toShowCategories(input());
    expect(rows.map((r) => r.id)).toEqual(["c1", "c2"]);
    expect(rows[0]!.approved.map((a) => a.name)).toEqual(["Raze", "Nova"]);
    expect(rows[0]!.stage).toBeNull();
    expect(rows[0]!.firstRound).toEqual([]);
  });

  it("shows the first round of a seeded bracket and that it can still change", () => {
    const rows = toShowCategories(
      input({
        stages: [{ id: "s1", category_id: "c1", kind: "bracket", status: "pending", size: 4 }],
        battles: [
          { stage_id: "s1", slot: 1, entry_a: "e2", entry_b: null, status: "pending" },
          { stage_id: "s1", slot: 0, entry_a: "e1", entry_b: "e2", status: "pending" },
          { stage_id: "s1", slot: 2, entry_a: null, entry_b: null, status: "pending" },
        ],
      }),
    );
    const bracket = rows[0]!;
    expect(bracket.firstRound.map((p) => p.slot)).toEqual([0, 1]);
    expect(bracket.firstRound[0]!.a?.name).toBe("Raze");
    expect(bracket.firstRound[1]!.b).toBeNull();
    expect(bracket.started).toBe(false);
  });

  it("locks the bracket once a battle has started", () => {
    const rows = toShowCategories(
      input({
        stages: [{ id: "s1", category_id: "c1", kind: "bracket", status: "pending", size: 4 }],
        battles: [{ stage_id: "s1", slot: 0, entry_a: "e1", entry_b: "e2", status: "live" }],
      }),
    );
    expect(rows[0]!.started).toBe(true);
  });

  it("EVT-2 carries the dance style of each category", () => {
    const rows = toShowCategories(
      input({
        categories: [
          { id: "c1", name: "Breaking 1v1", style: "Breaking", format: "1v1" },
          { id: "c2", name: "Solo", format: "solo_stage" },
        ],
      }),
    );
    expect(rows.map((r) => r.style)).toEqual(["Breaking", ""]);
  });

  it("finds the stage of a solo category", () => {
    const rows = toShowCategories(
      input({
        stages: [{ id: "s2", category_id: "c2", kind: "final", status: "pending", size: null }],
      }),
    );
    expect(rows[1]!.stage).toEqual({ id: "s2", status: "pending" });
  });
});

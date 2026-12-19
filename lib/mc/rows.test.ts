import { describe, expect, it } from "vitest";
import { maxExtensionsOf, toMcInput, type McRaw } from "./rows";

const raw: McRaw = {
  categories: [
    { id: "c1", name: "Popping", position: 0, format: "1v1", judging: { max_extensions: 1 } },
    { id: "c2", name: "Audition", position: 1, format: "audition", judging: {} },
    { id: "c3", name: "Solo", position: 2, format: "solo_stage", judging: null },
  ],
  stages: [
    { id: "s1", category_id: "c1", kind: "bracket", position: 0, status: "live" },
    { id: "s2", category_id: "c2", kind: "prelim", position: 0, status: "pending" },
    { id: "s3", category_id: "c3", kind: "final", position: 0, status: "pending" },
  ],
  battles: [
    {
      id: "b1",
      stage_id: "s1",
      slot: 0,
      rounds: 2,
      current_round: 2,
      status: "decided",
      reveal: true,
      entry_a: "raze",
      entry_b: null,
      winner: "raze",
      walkover: false,
    },
  ],
  rounds: [
    { battle_id: "b1", result: "a" },
    { battle_id: "b1", result: "a" },
  ],
  names: new Map([["raze", "Raze"]]),
  queues: { s2: [{ entry_id: "t", name: null, entry_no: 4, queue_status: "on_stage" }] },
  live: null,
  progress: null,
};

describe("LIVE-5 rows to MC input", () => {
  it("picks the mode from the stage and the category format", () => {
    expect(toMcInput(raw).stages.map((s) => s.mode)).toEqual(["bracket", "audition", "solo"]);
  });

  it("names sides, counts rounds won and reads the extension limit", () => {
    const [battle] = toMcInput(raw).battles;
    expect(battle).toMatchObject({
      a: { id: "raze", name: "Raze" },
      b: { id: null, name: "To be decided" },
      won: { a: 2, b: 0 },
      maxExtensions: 1,
    });
  });

  it("names an artist without a profile by entry number and defaults the live state", () => {
    const input = toMcInput(raw);
    expect(input.artists.s2).toEqual([{ entryId: "t", name: "Entry 4", status: "on_stage" }]);
    expect(input.live).toEqual({
      screen: "waiting",
      battleId: null,
      categoryId: null,
      entryId: null,
    });
  });

  it("limits extension rounds to 0 to 9 and defaults to 3", () => {
    expect(maxExtensionsOf({ max_extensions: 40 })).toBe(9);
    expect(maxExtensionsOf({ max_extensions: -2 })).toBe(0);
    expect(maxExtensionsOf(undefined)).toBe(3);
  });
});

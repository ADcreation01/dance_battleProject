import { describe, expect, it } from "vitest";
import { bracketRounds, toFlow, type FlowBattleRow } from "./flow-rows";

const names = new Map([
  ["e1", "Kid Flux"],
  ["e2", "Sly"],
  ["e3", "Raze"],
  ["e4", "Nova"],
]);
const battle = (slot: number, over: Partial<FlowBattleRow> = {}): FlowBattleRow => ({
  id: `b${slot}`,
  stage_id: "s1",
  slot,
  entry_a: null,
  entry_b: null,
  status: "pending",
  winner: null,
  ...over,
});

const base = {
  taken: 4,
  capacity: 16,
  closesAt: "2026-12-25T10:00:00Z",
  closesLabel: "25 Dec",
  now: Date.parse("2026-12-20T10:00:00Z"),
  names,
};

describe("SHR-3 tournament flow", () => {
  it("shows registration as the current stage before anything starts", () => {
    const flow = toFlow({
      ...base,
      stages: [{ id: "s1", kind: "bracket", size: 4, position: 0, status: "pending" }],
      battles: [],
      rounds: [],
    });
    expect(flow.stages[0]).toMatchObject({ label: "Registration", state: "now" });
    expect(flow.stages[0]!.note).toBe("4 of 16 places taken · closes 25 Dec");
    expect(flow.stages[1]).toMatchObject({ label: "Top 4", state: "next" });
    expect(flow.champion.note).toBe("Decided on the day");
  });

  it("lays a bracket out in rounds with rounds won", () => {
    const rounds = bracketRounds(
      4,
      [
        battle(0, { entry_a: "e1", entry_b: "e2", status: "decided", winner: "e1" }),
        battle(1, { entry_a: "e3", entry_b: "e4", status: "live" }),
        battle(2),
      ],
      [
        { battle_id: "b0", result: "a" },
        { battle_id: "b0", result: "a" },
        { battle_id: "b0", result: "b" },
      ],
      names,
    );
    expect(rounds.map((r) => r.name)).toEqual(["Semi", "Final"]);
    expect(rounds[0]!.matches[0]).toMatchObject({
      a: { name: "Kid Flux", wins: 2 },
      b: { name: "Sly", wins: 1 },
    });
    expect(rounds[0]!.matches[1]!.live).toBe(true);
    // Not started: no scores yet, and nobody has advanced.
    expect(rounds[1]!.matches[0]).toMatchObject({ a: { name: undefined, wins: undefined } });
  });

  it("names rounds Top 16, Top 8, Semi and Final for a 16 bracket", () => {
    expect(bracketRounds(16, [], [], names).map((r) => r.name)).toEqual([
      "Top 16",
      "Top 8",
      "Semi",
      "Final",
    ]);
  });

  it("marks finished stages, the live battle and the champion", () => {
    const flow = toFlow({
      ...base,
      stages: [{ id: "s1", kind: "bracket", size: 4, position: 0, status: "done" }],
      battles: [
        battle(0, { entry_a: "e1", entry_b: "e2", status: "decided", winner: "e1" }),
        battle(1, { entry_a: "e3", entry_b: "e4", status: "decided", winner: "e4" }),
        battle(2, { entry_a: "e1", entry_b: "e4", status: "decided", winner: "e4" }),
      ],
      rounds: [],
    });
    expect(flow.stages[0]!.state).toBe("done");
    expect(flow.stages[1]).toMatchObject({ state: "done", note: "3 of 3 battles finished" });
    expect(flow.champion).toEqual({ note: "Champion", name: "Nova" });
  });

  it("says who is on now while a battle is live", () => {
    const flow = toFlow({
      ...base,
      stages: [{ id: "s1", kind: "bracket", size: 4, position: 0, status: "live" }],
      battles: [battle(0, { entry_a: "e3", entry_b: "e4", status: "live" }), battle(1), battle(2)],
      rounds: [],
    });
    expect(flow.stages[0]!.state).toBe("done");
    expect(flow.stages[1]).toMatchObject({ state: "now", note: "Raze vs Nova is on now" });
  });

  it("writes entry counts in plain words", () => {
    const one = toFlow({
      ...base,
      taken: 1,
      closesAt: "2026-12-01T00:00:00Z",
      stages: [],
      battles: [],
      rounds: [],
    });
    expect(one.stages[0]).toMatchObject({ state: "done", note: "1 entry" });
    const many = toFlow({
      ...base,
      taken: 12,
      closesAt: "2026-12-01T00:00:00Z",
      stages: [],
      battles: [],
      rounds: [],
    });
    expect(many.stages[0]!.note).toBe("12 entries");
  });
});

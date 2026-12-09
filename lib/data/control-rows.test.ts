import { describe, expect, it } from "vitest";
import {
  canStart,
  describeRound,
  standings,
  toProgress,
  toQueue,
  type QueueBattleRow,
} from "./control-rows";

const row = (over: Partial<QueueBattleRow> & { id: string; slot: number }): QueueBattleRow => ({
  rounds: 3,
  current_round: 1,
  status: "pending",
  reveal: false,
  entry_a: "e1",
  entry_b: "e2",
  winner: null,
  walkover: false,
  stages: { kind: "bracket", size: 8, position: 0, categories: { name: "1v1 Breaking" } },
  ...over,
});
const names = [
  { id: "e1", name: "Raze", handle: null, crew_slug: null },
  { id: "e2", name: "Nova", handle: null, crew_slug: null },
];

describe("LIVE-1 run-of-show queue", () => {
  it("orders battles by stage, then slot, and names them", () => {
    const queue = toQueue(
      [
        row({
          id: "late",
          slot: 0,
          stages: { kind: "final", size: null, position: 1, categories: { name: "Crew" } },
        }),
        row({ id: "b2", slot: 1 }),
        row({ id: "b1", slot: 0 }),
      ],
      names,
    );
    expect(queue.map((b) => b.id)).toEqual(["b1", "b2", "late"]);
    expect(queue[0]!.label).toBe("1v1 Breaking · Top 8 · Battle 1");
    expect(queue[0]!.title).toBe("Raze vs Nova");
  });

  it("only starts a pending battle with both sides known", () => {
    const [ready] = toQueue([row({ id: "x", slot: 0 })], names);
    const [open] = toQueue([row({ id: "y", slot: 4, entry_b: null })], names);
    const [live] = toQueue([row({ id: "z", slot: 5, status: "live" })], names);
    expect([canStart(ready!), canStart(open!), canStart(live!)]).toEqual([true, false, false]);
    expect(open!.b.name).toBe("To be decided");
  });

  it("describes a round and counts rounds won", () => {
    const [battle] = toQueue([row({ id: "x", slot: 0 })], names);
    const won = { round: 1, a_votes: 2, b_votes: 1, tie_votes: 0, result: "a" };
    const tied = { round: 2, a_votes: 1, b_votes: 1, tie_votes: 1, result: "tie" };
    expect(describeRound(won, battle!)).toBe("Round 1: Raze takes it (2–1)");
    expect(describeRound(tied, battle!)).toMatch(/tied/);
    expect(standings([won, tied, { ...won, round: 3, result: "b" }])).toEqual({ a: 1, b: 1 });
  });

  it("reads the vote progress without any choices", () => {
    expect(toProgress({ votes_in: 2, judges: 3, round: 1 })).toEqual({ votesIn: 2, judges: 3 });
    expect(toProgress(null)).toBeNull();
    expect(toProgress({ votes_in: "x" })).toBeNull();
  });
});

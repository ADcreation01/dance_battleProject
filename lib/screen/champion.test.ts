import { describe, expect, it } from "vitest";
import type { FlowBattleRow, FlowRoundRow } from "@/lib/data/flow-rows";
import { MAX_ROUNDS_SHOWN, toChampionData, type EntryLabel } from "./champion";

// LIVE-3: a Top 4 bracket. Slots 0-1 are the semi-finals, slot 2 is the final.
const entries = new Map<string, EntryLabel>([
  ["e1", { name: "Raze", note: "@raze" }],
  ["e2", { name: "Nova", note: "" }],
  ["e3", { name: "Viper", note: "urban-pulse" }],
  ["e4", { name: "Kid Flux", note: "@kidflux" }],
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
const rounds = (battleId: string, results: string[]): FlowRoundRow[] =>
  results.map((result) => ({ battle_id: battleId, result }));
const input = (battles: FlowBattleRow[], r: FlowRoundRow[] = [], prize: string | null = null) => ({
  category: "1v1 Breaking",
  size: 4,
  battles,
  rounds: r,
  entries,
  prize,
});

describe("LIVE-3 bracket and champion on the battle screen", () => {
  it("shows the bracket so far with no champion until the final is decided", () => {
    const data = toChampionData(
      input([
        battle(0, { entry_a: "e1", entry_b: "e2", status: "decided", winner: "e1" }),
        battle(1, { entry_a: "e3", entry_b: "e4", status: "live" }),
        battle(2, { entry_a: "e1" }),
      ]),
    );
    expect(data.champion).toBeNull();
    expect(data.title).toBe("1v1 Breaking · Bracket");
    expect(data.rounds.map((r) => r.name)).toEqual(["Semi", "Final"]);
    // A side that is not known yet reads TBD, never a blank.
    expect(data.rounds[1]!.matches[0]).toEqual({ a: "Raze", b: "TBD", winsA: 0, winsB: 0 });
  });

  it("counts the rounds each side won in a battle", () => {
    const data = toChampionData(
      input(
        [
          battle(0, { entry_a: "e1", entry_b: "e2", status: "decided", winner: "e1" }),
          battle(1, { entry_a: "e3", entry_b: "e4", status: "live" }),
          battle(2),
        ],
        rounds("b0", ["a", "b", "a"]),
      ),
    );
    expect(data.rounds[0]!.matches[0]).toEqual({ a: "Raze", b: "Nova", winsA: 2, winsB: 1 });
    // A battle that has not started shows no wins.
    expect(data.rounds[0]!.matches[1]).toMatchObject({ winsA: 0, winsB: 0 });
  });

  it("names the champion with the final score, the prize and the rounds won", () => {
    const battles = [
      battle(0, { entry_a: "e1", entry_b: "e2", status: "decided", winner: "e1" }),
      battle(1, { entry_a: "e3", entry_b: "e4", status: "decided", winner: "e4" }),
      battle(2, { entry_a: "e1", entry_b: "e4", status: "decided", winner: "e4" }),
    ];
    const data = toChampionData(
      input(
        battles,
        [
          ...rounds("b0", ["a", "a"]),
          ...rounds("b1", ["b", "b"]),
          ...rounds("b2", ["b", "a", "b"]),
        ],
        "₹10,000",
      ),
    );
    expect(data.title).toBe("1v1 Breaking · Final result");
    expect(data.champion).toEqual({
      name: "Kid Flux",
      line: "@kidflux",
      facts: [
        { value: "2–1", label: "Final vs Raze" },
        { value: "₹10,000", label: "Prize" },
        { value: "4", label: "Rounds won" },
      ],
    });
  });

  it("leaves out facts it does not have, such as a final won by walkover", () => {
    const data = toChampionData(
      input([
        battle(0, { entry_a: "e1", entry_b: "e2", status: "decided", winner: "e1" }),
        battle(1, { entry_a: "e3", entry_b: "e4", status: "decided", winner: "e3" }),
        battle(2, { entry_a: "e1", entry_b: "e3", status: "decided", winner: "e3" }),
      ]),
    );
    expect(data.champion).toEqual({ name: "Viper", line: "urban-pulse", facts: [] });
  });

  it("shows only the last four rounds of a big bracket so it fits the screen", () => {
    const size = 32;
    const data = toChampionData({ ...input([]), size });
    expect(data.rounds).toHaveLength(MAX_ROUNDS_SHOWN);
    expect(data.rounds.map((r) => r.name)).toEqual(["Top 16", "Top 8", "Semi", "Final"]);
  });
});

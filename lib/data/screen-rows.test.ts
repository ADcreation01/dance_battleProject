import { describe, expect, it } from "vitest";
import type { QueueBattleRow } from "./control-rows";
import { toScreenData } from "./screen-rows";

const battle = (over: Partial<QueueBattleRow> & { id: string; slot: number }): QueueBattleRow => ({
  rounds: 3,
  current_round: 1,
  status: "live",
  reveal: false,
  entry_a: "e1",
  entry_b: "e2",
  winner: null,
  walkover: false,
  stages: { kind: "bracket", size: 4, position: 0, categories: { name: "1v1", judging: {} } },
  ...over,
});
const live = {
  screen: "battle",
  round: 1,
  battle_id: "b1",
  category_id: "c1",
  timer_ends_at: null,
  timer_paused_remaining: null,
};
const names = ["e1", "e2", "e3", "e4"].map((id, i) => ({
  id,
  name: ["Raze", "Nova", "Viper", "Kid Flux"][i]!,
  handle: null,
  crew_slug: null,
}));
const judges = [
  { id: "j1", name: "Kaizen" },
  { id: "j2", name: null },
];

describe("LIVE-2 projector data", () => {
  it("shows no votes until the round is closed", () => {
    const data = toScreenData(
      live,
      [battle({ id: "b1", slot: 0 })],
      names,
      [],
      [{ judge_id: "j1", round: 1, choice: "a" }],
      judges,
    );
    expect(data.revealed).toBeNull();
  });

  it("shows each judge's vote of the current round once it is closed", () => {
    const data = toScreenData(
      live,
      [battle({ id: "b1", slot: 0, reveal: true })],
      names,
      [{ round: 1, a_votes: 1, b_votes: 1, tie_votes: 0, result: "tie" }],
      [
        { judge_id: "j1", round: 1, choice: "a" },
        { judge_id: "j2", round: 1, choice: "tie" },
        { judge_id: "j1", round: 2, choice: "b" },
      ],
      judges,
    );
    expect(data.revealed).toEqual([
      { name: "Kaizen", vote: "a" },
      { name: "Judge", vote: "tie" },
    ]);
    expect(data.results).toEqual(["tie"]);
  });

  it("stops the round pips at a gap and ignores unknown choices", () => {
    const rounds = [
      { round: 1, a_votes: 2, b_votes: 0, tie_votes: 0, result: "a" },
      { round: 3, a_votes: 2, b_votes: 0, tie_votes: 0, result: "a" },
    ];
    const data = toScreenData(
      live,
      [battle({ id: "b1", slot: 0, reveal: true })],
      names,
      rounds,
      [{ judge_id: "j1", round: 1, choice: "x" }],
      judges,
    );
    expect(data.results).toEqual(["a"]);
    expect(data.revealed).toEqual([]);
  });

  it("names the winner and the next battle that is ready", () => {
    const data = toScreenData(
      live,
      [
        battle({ id: "b1", slot: 0, status: "decided", reveal: true, winner: "e2" }),
        battle({ id: "b2", slot: 1, status: "pending", entry_a: "e3", entry_b: "e4" }),
        battle({ id: "b3", slot: 2, status: "pending", entry_a: null, entry_b: null }),
      ],
      names,
      [],
      [],
      judges,
    );
    expect(data.winner).toBe("Nova");
    expect(data.upNext).toEqual({ title: "Viper vs Kid Flux", note: "1v1 · Top 4 · Battle 2" });
  });

  it("is empty when nothing is on", () => {
    const data = toScreenData(null, [], [], [], [], []);
    expect(data.view.screen).toBe("waiting");
    expect(data.upNext).toBeNull();
    expect(data.winner).toBeNull();
  });

  it("builds the bracket of the stage on stage and names the champion when the final is done", () => {
    const inStage = (over: Partial<QueueBattleRow> & { id: string; slot: number }) =>
      battle({ stage_id: "s1", ...over });
    const final = inStage({
      id: "b3",
      slot: 2,
      status: "decided",
      entry_a: "e1",
      entry_b: "e4",
      winner: "e4",
    });
    const rows = [
      inStage({ id: "b1", slot: 0, status: "decided", entry_a: "e1", entry_b: "e2", winner: "e1" }),
      inStage({ id: "b2", slot: 1, status: "decided", entry_a: "e3", entry_b: "e4", winner: "e4" }),
      final,
    ];
    const data = toScreenData(
      { ...live, screen: "results", battle_id: null },
      rows,
      names,
      [],
      [],
      judges,
      [
        { battle_id: "b3", result: "b" },
        { battle_id: "b3", result: "b" },
      ],
    );
    expect(data.bracket?.champion?.name).toBe("Kid Flux");
    expect(data.bracket?.rounds.map((r) => r.name)).toEqual(["Semi", "Final"]);
  });

  it("has no bracket when no bracket battle has been played and none is on stage", () => {
    const data = toScreenData(
      null,
      [battle({ id: "b1", slot: 0, stage_id: "s1" })],
      names,
      [],
      [],
      judges,
    );
    expect(data.bracket).toBeNull();
  });
});

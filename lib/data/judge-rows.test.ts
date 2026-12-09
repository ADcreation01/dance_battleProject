import { describe, expect, it } from "vitest";
import { toJudgeView, type BattleRow, type LiveStateRow } from "./judge-rows";

const live: LiveStateRow = {
  screen: "battle",
  round: 2,
  battle_id: "b1",
  category_id: "c1",
  timer_ends_at: null,
  timer_paused_remaining: null,
};
const battle: BattleRow = {
  id: "b1",
  slot: 2,
  rounds: 3,
  current_round: 2,
  status: "live",
  reveal: false,
  entry_a: "e1",
  entry_b: "e2",
  stages: { kind: "bracket", size: 8, categories: { name: "1v1 Breaking", judging: {} } },
};
const names = [
  { id: "e1", name: "Raze", handle: "raze", crew_slug: null },
  { id: "e2", name: "Nova", handle: null, crew_slug: "street-saints" },
];

describe("JDG-2 judge view from live_state", () => {
  it("names the battle and both sides", () => {
    const view = toJudgeView(live, battle, names);
    expect(view.battle?.label).toBe("1v1 Breaking · Top 8 · Battle 3");
    expect(view.battle?.a).toEqual({ name: "Raze", note: "@raze" });
    expect(view.battle?.b).toEqual({ name: "Nova", note: "street-saints" });
  });

  it("takes the voting round from the battle, which is what the server checks", () => {
    expect(toJudgeView({ ...live, round: 1 }, battle, names).round).toBe(2);
  });

  it("is open only while the battle is live", () => {
    expect(toJudgeView(live, battle, names).open).toBe(true);
    expect(toJudgeView(live, { ...battle, status: "decided" }, names).open).toBe(false);
  });

  it("waits when nothing is set, or when the screen is unknown", () => {
    expect(toJudgeView(null, null, []).screen).toBe("waiting");
    expect(toJudgeView({ ...live, screen: "weird" }, null, []).screen).toBe("waiting");
    expect(toJudgeView(null, null, []).battle).toBeNull();
  });

  it("reads the timed battle clock and turn length from the category", () => {
    const timed = {
      ...battle,
      stages: {
        ...battle.stages,
        categories: { name: "x", judging: { total_seconds: 90, turn_seconds: 30 } },
      },
    };
    const view = toJudgeView(
      {
        ...live,
        screen: "timed",
        timer_ends_at: "2026-12-26T10:00:00Z",
        timer_paused_remaining: 12,
      },
      timed,
      names,
    );
    expect(view.timerEndsAt).toBe(Date.parse("2026-12-26T10:00:00Z"));
    expect(view.timerPausedLeft).toBe(12);
    expect([view.timerTotal, view.turnSeconds]).toEqual([90, 30]);
  });
});

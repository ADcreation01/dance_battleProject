import { describe, expect, it } from "vitest";
import { battleWinner, tallyRound, turnAt } from "./run";

// The same cases as supabase/tests/battles.test.sql, which checks `submit_vote` and `close_round`.
describe("BAT-3 round and battle results (same as the SQL functions)", () => {
  it("wins a round by majority", () => {
    expect(tallyRound(["a", "a", "b"])).toBe("a");
    expect(tallyRound(["b", "b", "a"])).toBe("b");
  });

  it("calls equal sides, or more tie votes than either side, a tied round", () => {
    expect(tallyRound(["a", "b"])).toBe("tie");
    expect(tallyRound(["tie", "tie", "a"])).toBe("tie");
    expect(tallyRound(["a", "tie", "b"])).toBe("tie");
    expect(tallyRound([])).toBe("tie");
  });

  it("decides a two-round battle only when one side wins both", () => {
    expect(battleWinner(["a"], 2)).toBeNull();
    expect(battleWinner(["a", "a"], 2)).toBe("a");
    expect(battleWinner(["a", "b"], 2)).toBeNull();
  });

  it("goes to an extension round when the rounds are split, and the next win decides", () => {
    expect(battleWinner(["a", "b", "a"], 2)).toBe("a");
    expect(battleWinner(["a", "b", "tie"], 3)).toBeNull();
  });

  it("decides a three-round final as soon as one side has two wins", () => {
    expect(battleWinner(["b", "b"], 3)).toBe("b");
  });
});

describe("BAT-7 timed rotation", () => {
  it("says whose turn it is and when it switches", () => {
    expect(turnAt(0, 30)).toEqual({ side: "a", secondsToSwitch: 30, slot: 0 });
    expect(turnAt(45, 30)).toEqual({ side: "b", secondsToSwitch: 15, slot: 1 });
  });
});

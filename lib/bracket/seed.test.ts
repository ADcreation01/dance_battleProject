import { describe, expect, it } from "vitest";
import { battleCount, firstRound, nextSlot, seedOrder } from "./seed";

describe("BAT-2 bracket seeding", () => {
  it("pairs seed 1 with the lowest seed (same as seed_bracket)", () => {
    expect(firstRound(4)).toEqual([
      [1, 4],
      [2, 3],
    ]);
    expect(firstRound(8)).toEqual([
      [1, 8],
      [4, 5],
      [2, 7],
      [3, 6],
    ]);
  });

  it("keeps seeds 1 and 2 apart until the final", () => {
    for (const size of [4, 8, 16, 32]) {
      const order = seedOrder(size);
      const half = size / 2;
      expect(order.slice(0, half)).toContain(1);
      expect(order.slice(half)).toContain(2);
      expect(new Set(order).size).toBe(size);
    }
  });

  it("makes one fewer battle than there are entries", () => {
    expect(battleCount(4)).toBe(3);
    expect(battleCount(32)).toBe(31);
  });
});

describe("BAT-2, BAT-3 winners advance (same as bracket_next)", () => {
  it("sends the first two battles of a four-entry bracket to the final", () => {
    expect(nextSlot(4, 0)).toEqual({ slot: 2, side: "a" });
    expect(nextSlot(4, 1)).toEqual({ slot: 2, side: "b" });
    expect(nextSlot(4, 2)).toBeNull();
  });

  it("walks an eight-entry bracket round by round", () => {
    expect(nextSlot(8, 0)).toEqual({ slot: 4, side: "a" });
    expect(nextSlot(8, 1)).toEqual({ slot: 4, side: "b" });
    expect(nextSlot(8, 2)).toEqual({ slot: 5, side: "a" });
    expect(nextSlot(8, 3)).toEqual({ slot: 5, side: "b" });
    expect(nextSlot(8, 4)).toEqual({ slot: 6, side: "a" });
    expect(nextSlot(8, 5)).toEqual({ slot: 6, side: "b" });
    expect(nextSlot(8, 6)).toBeNull();
  });
});

// BAT-2: how a single-elimination bracket is seeded and how winners move on. Mirrors the SQL
// functions `seed_bracket` and `private.bracket_next`; supabase/tests/battles.test.sql and
// seed.test.ts check the same cases.

export const bracketSizes = [4, 8, 16, 32] as const;
export type BracketSize = (typeof bracketSizes)[number];

/**
 * Seeds in first-round order, two by two: for eight entries 1v8, 4v5, 2v7, 3v6. Seed 1 meets the
 * lowest seed, and seeds 1 and 2 can only meet in the final.
 */
export function seedOrder(size: number): number[] {
  let order = [1, 2];
  let m = 2;
  while (m < size) {
    m *= 2;
    const next: number[] = [];
    for (const seed of order) next.push(seed, m + 1 - seed);
    order = next;
  }
  return order;
}

/** The first-round pairs of seeds, in slot order. */
export function firstRound(size: number): [number, number][] {
  const order = seedOrder(size);
  const pairs: [number, number][] = [];
  for (let i = 0; i < order.length; i += 2) pairs.push([order[i]!, order[i + 1]!]);
  return pairs;
}

/**
 * Where the winner of `slot` goes in a bracket of `size` entries. Slots count from 0: the first
 * round takes slots 0 to size/2 - 1, the next round follows, the final is the last slot.
 * Returns null for the final.
 */
export function nextSlot(size: number, slot: number): { slot: number; side: "a" | "b" } | null {
  let start = 0;
  let width = size / 2;
  while (slot >= start + width) {
    start += width;
    width /= 2;
  }
  if (width === 1) return null;
  return {
    slot: start + width + Math.floor((slot - start) / 2),
    side: (slot - start) % 2 === 0 ? "a" : "b",
  };
}

/** Number of battles in a bracket: one fewer than the entries. */
export const battleCount = (size: number) => size - 1;

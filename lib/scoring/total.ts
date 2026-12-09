// A judge's own total on a score sheet (JDG-4). The system's full ranking (drop high and low,
// penalties, tie-breaks: STG-2, STG-3) is a separate function in step 4.

export type Criterion = { name: string; weight: number; max: number };

/** Weighted total of what has been scored so far, and the most it could be. */
export function sheetTotal(values: readonly (number | null)[], criteria: readonly Criterion[]) {
  let total = 0;
  let max = 0;
  let scored = 0;
  criteria.forEach((criterion, index) => {
    max += criterion.max * criterion.weight;
    const value = values[index];
    if (value !== null && value !== undefined) {
      total += value * criterion.weight;
      scored += 1;
    }
  });
  return { total, max, scored, complete: scored === criteria.length };
}

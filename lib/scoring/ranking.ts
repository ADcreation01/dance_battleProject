// STG-2 and STG-3: turns the judges' sheets into placements. Mirrors the SQL function
// `compute_stage_ranking`, and both are tested against the same fixtures.
import { sheetTotal, type Criterion } from "./total";

export type Sheet = { judge: string; values: readonly (number | null)[] };

export type Entry = {
  id: string;
  name: string;
  sheets: readonly Sheet[];
  /** Points taken off for overtime, props or a fall. */
  penalty: number;
};

export type Rules = {
  criteria: readonly Criterion[];
  /** Drop each entry's highest and lowest judge total. Needs at least 3 judges to apply. */
  dropHighLow: boolean;
  /** Index of the criterion that breaks a tie first. The head judge breaks what is left. */
  tieBreakCriterion?: number;
  headJudge?: string;
};

export type Ranked = {
  id: string;
  name: string;
  place: number;
  /** Average of the counted judge totals, before the penalty. */
  average: number;
  penalty: number;
  total: number;
  judgeTotals: { judge: string; total: number; dropped: boolean }[];
  /** True when still level after every tie-break; the place is then shared. */
  tied: boolean;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

function judgeTotals(entry: Entry, rules: Rules) {
  const totals = entry.sheets
    .map((sheet) => ({ judge: sheet.judge, ...sheetTotal(sheet.values, rules.criteria) }))
    .filter((t) => t.complete)
    .map((t) => ({ judge: t.judge, total: t.total, dropped: false }));
  if (rules.dropHighLow && totals.length >= 3) {
    const sorted = [...totals].sort((a, b) => a.total - b.total);
    sorted[0]!.dropped = true;
    sorted[sorted.length - 1]!.dropped = true;
  }
  return totals;
}

function criterionAverage(entry: Entry, index: number) {
  const values = entry.sheets
    .map((s) => s.values[index])
    .filter((v): v is number => v !== null && v !== undefined);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

/** Ranks entries. Entries nobody has finished scoring are listed last with a total of 0. */
export function rankEntries(entries: readonly Entry[], rules: Rules): Ranked[] {
  const scored = entries.map((entry) => {
    const totals = judgeTotals(entry, rules);
    const counted = totals.filter((t) => !t.dropped);
    const average = counted.length ? counted.reduce((a, t) => a + t.total, 0) / counted.length : 0;
    const base = {
      id: entry.id,
      name: entry.name,
      average: round2(average),
      penalty: entry.penalty,
      total: round2(Math.max(0, average - entry.penalty)),
      judgeTotals: totals,
    };
    return { entry, base, hasScores: counted.length > 0 };
  });

  const tieKey = (item: (typeof scored)[number]) => [
    item.base.total,
    rules.tieBreakCriterion === undefined
      ? 0
      : criterionAverage(item.entry, rules.tieBreakCriterion),
    rules.headJudge
      ? (item.base.judgeTotals.find((t) => t.judge === rules.headJudge)?.total ?? 0)
      : 0,
  ];

  scored.sort((a, b) => {
    if (a.hasScores !== b.hasScores) return a.hasScores ? -1 : 1;
    const ka = tieKey(a);
    const kb = tieKey(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i]! - ka[i]!;
    return a.base.name.localeCompare(b.base.name);
  });

  const result: Ranked[] = [];
  scored.forEach((item, index) => {
    const prev = scored[index - 1];
    const level =
      prev && prev.hasScores === item.hasScores && tieKey(prev).join() === tieKey(item).join();
    const place = level ? result[index - 1]!.place : index + 1;
    result.push({ ...item.base, place, tied: false });
    if (level) {
      result[index - 1]!.tied = true;
      result[index]!.tied = true;
    }
  });
  return result;
}

/**
 * STG-3: when judges' scores, the chosen criterion and the head judge still leave entries level,
 * the organizer picks who goes first. Only the entries level with the chosen one are reordered.
 */
export function breakTie(ranked: readonly Ranked[], firstId: string): Ranked[] {
  const chosen = ranked.find((r) => r.id === firstId);
  if (!chosen || !chosen.tied) return [...ranked];
  const group = ranked.filter((r) => r.place === chosen.place);
  const order = [chosen, ...group.filter((r) => r.id !== firstId)];
  const rest = ranked.filter((r) => r.place !== chosen.place);
  const first = ranked.findIndex((r) => r.place === chosen.place);
  const merged = [...rest.slice(0, first), ...order, ...rest.slice(first)];
  return merged.map((r, i) => {
    const inGroup = order.includes(r);
    return inGroup ? { ...r, place: chosen.place + (i - first), tied: false } : r;
  });
}

// Results of a scored category (STG-2 to STG-4), turned from database rows into what the organizer
// page and the public leaderboard show. Free of Supabase so it can be tested with plain objects.
import type { Board, Standing } from "@/lib/mock/show";
import type { Ranked } from "@/lib/scoring/ranking";

export type PublishMode = "none" | "placements" | "totals" | "full";
export type ShownMode = Exclude<PublishMode, "none">;

export const toPublishMode = (value: unknown): PublishMode =>
  value === "placements" || value === "totals" || value === "full" ? value : "none";

export type RankRow = {
  entry_id: string;
  name: string;
  place: number;
  average: number;
  penalty: number;
  total: number;
  tied: boolean;
};

export type SheetRow = {
  entry_id: string;
  judge_id: string;
  judge: string;
  total: number;
  dropped: boolean;
};

export type PenaltyRow = { entry_id: string; kind: string; points: number };

/** The stage a category's results come from: the final if there is one, else the first. Never a bracket. */
export function resultsStage<T extends { id: string; kind: string; position: number }>(
  stages: readonly T[],
): T | null {
  const own = stages.filter((s) => s.kind !== "bracket");
  return (
    own.find((s) => s.kind === "final") ??
    [...own].sort((a, b) => a.position - b.position)[0] ??
    null
  );
}

/** Joins the ranking with each judge's total. Numbers can arrive as text from the database. */
export function toRanked(ranks: readonly RankRow[], sheets: readonly SheetRow[]): Ranked[] {
  return ranks.map((r) => ({
    id: r.entry_id,
    name: r.name,
    place: Number(r.place),
    average: Number(r.average),
    penalty: Number(r.penalty),
    total: Number(r.total),
    tied: r.tied,
    judgeTotals: sheets
      .filter((s) => s.entry_id === r.entry_id)
      .map((s) => ({ judge: s.judge, total: Number(s.total), dropped: s.dropped })),
  }));
}

/** Every judge who has a sheet, in the order the columns appear. */
export const judgeNames = (ranked: readonly Ranked[]): string[] =>
  [...new Set(ranked.flatMap((r) => r.judgeTotals.map((t) => t.judge)))].sort();

const kindLabel: Record<string, string> = {
  overtime: "Overtime",
  props: "Prop left on stage",
  fall: "Fall",
  other: "Penalty",
};

/** "Overtime (−1), Fall (−0.5)" per entry. */
export function penaltyNotes(rows: readonly PenaltyRow[]): Record<string, string> {
  const notes: Record<string, string[]> = {};
  for (const p of rows) {
    (notes[p.entry_id] ??= []).push(`${kindLabel[p.kind] ?? "Penalty"} (−${Number(p.points)})`);
  }
  return Object.fromEntries(Object.entries(notes).map(([id, list]) => [id, list.join(", ")]));
}

export type PublicResultRow = {
  entry_id: string;
  name: string;
  place: number;
  tied: boolean;
  total: number | null;
  mode: string;
  judges: unknown;
};

type JudgeTotal = { judge: string; total: number };

const judgeTotalsOf = (value: unknown): JudgeTotal[] =>
  Array.isArray(value)
    ? value.flatMap((v) => {
        const o = v as { judge?: unknown; total?: unknown };
        return typeof o?.judge === "string" ? [{ judge: o.judge, total: Number(o.total) }] : [];
      })
    : [];

/**
 * The public leaderboard board for a published category. What is shown follows the mode the
 * organizer chose: the database already withholds totals and sheets the mode does not allow.
 * Tied entries keep the shared place, so the list is in place order and a place can repeat.
 */
export function toBoard(rows: readonly PublicResultRow[]): Board | null {
  if (rows.length === 0) return null;
  const mode = toPublishMode(rows[0]!.mode);
  if (mode === "none") return null;
  const judges =
    mode === "full"
      ? [...new Set(rows.flatMap((r) => judgeTotalsOf(r.judges).map((j) => j.judge)))].sort()
      : undefined;
  const standings: Standing[] = [...rows]
    .sort((a, b) => a.place - b.place || a.name.localeCompare(b.name))
    .map((r) => ({
      name: r.name,
      city: "",
      place: Number(r.place),
      score: r.total === null ? undefined : Number(r.total),
      judgeScores:
        judges &&
        judges.map((j) => judgeTotalsOf(r.judges).find((t) => t.judge === j)?.total ?? Number.NaN),
    }));
  return { kind: "so-far", unit: "points", publish: mode, judges, rows: standings };
}

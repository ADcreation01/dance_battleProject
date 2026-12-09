// Solo stages and auditions as the judge phone and the control screen need them (JDG-4, AUD-1,
// AUD-2): which stage is on, the score sheet, how a decision is made, and the running order.
// Free of Supabase so it can be tested with plain objects.
import type { AuditionQueue, ArtistStatus } from "@/lib/battle/queue";
import type { Artist } from "@/lib/mock/judging";
import type { Criterion } from "@/lib/scoring/total";

export type StageRow = { id: string; kind: string; position: number; status: string };

/** The stage a category's show runs on: the live one, else the first that is not a bracket. */
export function pickStage<T extends StageRow>(stages: readonly T[]): T | null {
  const own = stages.filter((s) => s.kind !== "bracket" && s.status !== "done");
  return (
    own.find((s) => s.status === "live") ??
    [...own].sort((a, b) => a.position - b.position)[0] ??
    null
  );
}

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const positive = (value: unknown, fallback: number) =>
  typeof value === "number" && value > 0 ? value : fallback;

/** The score sheet of a category. Weight 1 and a top score of 10 when left out, as in the database. */
export function criteriaOf(judging: unknown): Criterion[] {
  const list = object(judging).criteria;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const c = object(item);
    return typeof c.name === "string" && c.name
      ? [{ name: c.name, weight: positive(c.weight, 1), max: positive(c.max, 10) }]
      : [];
  });
}

export type DecisionMethod = "pass_fail" | "points" | "rank";

export function methodOf(judging: unknown): DecisionMethod {
  const type = object(judging).decision_type;
  return type === "points" ? "points" : type === "running_rank" ? "rank" : "pass_fail";
}

/** Audition time per artist: 60 seconds unless set, between 10 seconds and an hour. */
export function performanceSeconds(judging: unknown): number {
  const value = positive(object(judging).performance_seconds, 60);
  return Math.min(3600, Math.max(10, Math.round(value)));
}

export type QueueRow = {
  entry_id: string;
  name: string | null;
  entry_no: number;
  queue_position: number | null;
  queue_status: string;
};

const statusOf: Record<string, ArtistStatus> = {
  waiting: "waiting",
  on_stage: "stage",
  done: "done",
  absent: "absent",
};

/** The running order as the audition screens use it. The rows already come in running order. */
export function toAuditionQueue(rows: readonly QueueRow[]): {
  queue: AuditionQueue;
  artists: Artist[];
} {
  return {
    queue: {
      order: rows.map((r) => r.entry_id),
      status: Object.fromEntries(
        rows.map((r) => [r.entry_id, statusOf[r.queue_status] ?? "waiting"]),
      ),
    },
    artists: rows.map((r) => ({
      id: r.entry_id,
      name: r.name ?? `Entry ${r.entry_no}`,
      note: `Entry #${r.entry_no}`,
      absent: r.queue_status === "absent",
    })),
  };
}

/** The 10-chip points sheet is sent on the database's 0 to 100 scale. */
export const toPoints = (chip: number) => chip * 10;
export const fromPoints = (points: number) => Math.round(points / 10);

export type MyDecision = {
  entry_id: string;
  decision: string | null;
  points: number | null;
  rank_position: number | null;
};

/** What a judge's own saved decision looks like on their screen. */
export function decisionLabel(d: MyDecision): string {
  if (d.decision) return d.decision === "pass" ? "PASS" : "FAIL";
  if (d.points !== null) return `${fromPoints(d.points)} points`;
  if (d.rank_position !== null) return `Place ${d.rank_position}`;
  return "Saved";
}

export type ControlStageRow = StageRow & {
  categories: { id: string; name: string; format: string; judging?: unknown };
};

export type ControlStage = {
  id: string;
  kind: string;
  status: "pending" | "live" | "done";
  categoryId: string;
  categoryName: string;
  /** Auditions have a running order and a clock; everything else is scored on a sheet. */
  mode: "audition" | "score";
  seconds: number;
};

/** The event's stages that are not brackets, for the run-of-show to open and close. */
export function toControlStages(rows: readonly ControlStageRow[]): ControlStage[] {
  return rows
    .filter((r) => r.kind !== "bracket")
    .sort((a, b) => a.position - b.position || a.categories.name.localeCompare(b.categories.name))
    .map((r) => ({
      id: r.id,
      kind: r.kind,
      status: r.status as ControlStage["status"],
      categoryId: r.categories.id,
      categoryName: r.categories.name,
      mode: r.categories.format === "audition" ? "audition" : "score",
      seconds: performanceSeconds(r.categories.judging),
    }));
}

// LIVE-5: maps what the database returns into the MC page's input. Free of Supabase so it can be
// tested with plain objects.
import type { McArtist, McBattle, McInput, McScoring, McSide, McStage } from "./run";

export type McCategoryRow = {
  id: string;
  name: string;
  position: number;
  format: string;
  judging: unknown;
};
export type McStageRow = {
  id: string;
  category_id: string;
  kind: string;
  position: number;
  status: string;
};
export type McBattleRow = {
  id: string;
  stage_id: string;
  slot: number;
  rounds: number;
  current_round: number;
  status: string;
  reveal: boolean;
  entry_a: string | null;
  entry_b: string | null;
  winner: string | null;
  walkover: boolean;
};
export type McRoundRow = { battle_id: string; round?: number; result: string };
export type McQueueRow = {
  entry_id: string;
  name: string | null;
  entry_no: number;
  queue_status: string;
};
export type McLiveRow = {
  screen: string;
  battle_id: string | null;
  category_id: string | null;
  entry_id: string | null;
} | null;

export type McRaw = {
  categories: readonly McCategoryRow[];
  stages: readonly McStageRow[];
  battles: readonly McBattleRow[];
  rounds: readonly McRoundRow[];
  names: ReadonlyMap<string, string>;
  queues: Readonly<Record<string, readonly McQueueRow[]>>;
  live: McLiveRow;
  progress: { votesIn: number; judges: number } | null;
  scoring?: Readonly<Record<string, McScoring>>;
};

/** The answer of `stage_progress`, or null when it is not the shape we expect. */
export function toScoring(value: unknown): McScoring | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const keys = ["judges", "judges_done", "sheets_in", "sheets_expected"] as const;
  if (keys.some((k) => typeof v[k] !== "number")) return null;
  return {
    judges: v.judges as number,
    judgesDone: v.judges_done as number,
    sheetsIn: v.sheets_in as number,
    sheetsExpected: v.sheets_expected as number,
  };
}

/** Extension rounds after the planned rounds: 3 unless the category says otherwise, 0 to 9. */
export function maxExtensionsOf(judging: unknown): number {
  const value =
    judging && typeof judging === "object"
      ? (judging as Record<string, unknown>).max_extensions
      : undefined;
  return typeof value === "number" ? Math.min(9, Math.max(0, Math.round(value))) : 3;
}

const queueStatus: Record<string, McArtist["status"]> = {
  waiting: "waiting",
  on_stage: "on_stage",
  done: "done",
  absent: "absent",
};

export function toMcInput(raw: McRaw): McInput {
  const category = new Map(raw.categories.map((c) => [c.id, c]));
  const hasBattles = new Set(raw.battles.map((b) => b.stage_id));
  const side = (id: string | null): McSide => ({
    id,
    name: id ? (raw.names.get(id) ?? "Unknown") : "To be decided",
  });

  const stages: McStage[] = raw.stages
    .filter((s) => category.has(s.category_id))
    .map((s) => ({
      id: s.id,
      categoryId: s.category_id,
      position: s.position,
      status: s.status as McStage["status"],
      mode:
        s.kind === "bracket" || hasBattles.has(s.id)
          ? "bracket"
          : category.get(s.category_id)?.format === "audition"
            ? "audition"
            : "solo",
    }));

  const stageCategory = new Map(raw.stages.map((s) => [s.id, s.category_id]));
  const battles: McBattle[] = raw.battles.map((b) => {
    const results = raw.rounds.filter((r) => r.battle_id === b.id);
    return {
      id: b.id,
      stageId: b.stage_id,
      slot: b.slot,
      a: side(b.entry_a),
      b: side(b.entry_b),
      rounds: b.rounds,
      round: b.current_round,
      status: b.status as McBattle["status"],
      revealed: b.reveal,
      winnerId: b.winner,
      walkover: b.walkover,
      roundResult: results.find((r) => r.round === b.current_round)?.result as
        McBattle["roundResult"] | undefined,
      won: {
        a: results.filter((r) => r.result === "a").length,
        b: results.filter((r) => r.result === "b").length,
      },
      maxExtensions: maxExtensionsOf(category.get(stageCategory.get(b.stage_id) ?? "")?.judging),
    };
  });

  return {
    categories: raw.categories.map((c) => ({ id: c.id, name: c.name, position: c.position })),
    stages,
    battles,
    artists: Object.fromEntries(
      Object.entries(raw.queues).map(([stageId, rows]) => [
        stageId,
        rows.map((r) => ({
          entryId: r.entry_id,
          name: r.name ?? `Entry ${r.entry_no}`,
          status: queueStatus[r.queue_status] ?? "waiting",
        })),
      ]),
    ),
    live: {
      screen: raw.live?.screen ?? "waiting",
      battleId: raw.live?.battle_id ?? null,
      categoryId: raw.live?.category_id ?? null,
      entryId: raw.live?.entry_id ?? null,
    },
    progress: raw.progress,
    scoring: raw.scoring ?? {},
  };
}

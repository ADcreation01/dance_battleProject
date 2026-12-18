// What the run-of-show screen shows (LIVE-1), built from the battles of an event.
// Free of Supabase so it can be tested with plain objects.
import { stageLabel, type NameRow } from "./judge-rows";

export type QueueBattleRow = {
  id: string;
  slot: number;
  rounds: number;
  current_round: number;
  status: string;
  reveal: boolean;
  entry_a: string | null;
  entry_b: string | null;
  winner: string | null;
  walkover: boolean;
  /** Only the projector reads these two: which stage and category the battle belongs to. */
  stage_id?: string;
  stages: {
    kind: string;
    size: number | null;
    position: number;
    categories: { id?: string; name: string; judging?: unknown };
  };
};

export type Side = { id: string | null; name: string };

export type ControlBattle = {
  id: string;
  label: string;
  title: string;
  a: Side;
  b: Side;
  rounds: number;
  round: number;
  status: "pending" | "live" | "decided";
  /** True once the round is closed and its votes are shown. */
  revealed: boolean;
  winnerId: string | null;
  walkover: boolean;
};

export type RoundRow = {
  round: number;
  a_votes: number;
  b_votes: number;
  tie_votes: number;
  result: string;
};

export type Progress = { votesIn: number; judges: number };

function side(id: string | null, byId: Map<string, NameRow>): Side {
  return { id, name: id ? (byId.get(id)?.name ?? "Unknown") : "To be decided" };
}

/** Battles in the order they are fought: by stage, then by slot. */
export function toQueue(
  rows: readonly QueueBattleRow[],
  names: readonly NameRow[],
): ControlBattle[] {
  const byId = new Map(names.map((n) => [n.id, n]));
  return [...rows]
    .sort((x, y) => x.stages.position - y.stages.position || x.slot - y.slot)
    .map((row) => {
      const a = side(row.entry_a, byId);
      const b = side(row.entry_b, byId);
      const label = `${row.stages.categories.name} · ${stageLabel(row.stages.kind, row.stages.size)} · Battle ${row.slot + 1}`;
      return {
        id: row.id,
        label,
        title: `${a.name} vs ${b.name}`,
        a,
        b,
        rounds: row.rounds,
        round: row.current_round,
        status: row.status as ControlBattle["status"],
        revealed: row.reveal,
        winnerId: row.winner,
        walkover: row.walkover,
      };
    });
}

/** Both sides are known and the battle has not started: it can be put on. */
export const canStart = (battle: ControlBattle) =>
  battle.status === "pending" && battle.a.id !== null && battle.b.id !== null;

/** "Raze takes round 1 (2–1)", or the tie notice. */
export function describeRound(round: RoundRow, battle: ControlBattle) {
  if (round.result === "tie") return `Round ${round.round}: tied. Run an extension round.`;
  const winner = round.result === "a" ? battle.a.name : battle.b.name;
  const high = Math.max(round.a_votes, round.b_votes);
  const low = Math.min(round.a_votes, round.b_votes);
  return `Round ${round.round}: ${winner} takes it (${high}–${low}${round.tie_votes ? `, ${round.tie_votes} tie` : ""})`;
}

/** Rounds won so far by each side. */
export function standings(rounds: readonly RoundRow[]) {
  return {
    a: rounds.filter((r) => r.result === "a").length,
    b: rounds.filter((r) => r.result === "b").length,
  };
}

export function toProgress(value: unknown): Progress | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  return typeof v.votes_in === "number" && typeof v.judges === "number"
    ? { votesIn: v.votes_in, judges: v.judges }
    : null;
}

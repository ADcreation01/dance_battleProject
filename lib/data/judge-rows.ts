// What the judge screen shows, built from the live_state row and the battle it points at.
// Kept free of Supabase so it can be tested with plain objects.
import type { Battle } from "@/lib/mock/judging";

export type JudgeScreen = "waiting" | "battle" | "timed" | "score" | "audition" | "results";

export type LiveStateRow = {
  screen: string;
  round: number;
  battle_id: string | null;
  category_id: string | null;
  entry_id?: string | null;
  timer_ends_at: string | null;
  timer_paused_remaining: number | null;
};

export type BattleRow = {
  id: string;
  slot: number;
  rounds: number;
  current_round: number;
  status: string;
  reveal: boolean;
  entry_a: string | null;
  entry_b: string | null;
  stages: { kind: string; size: number | null; categories: { name: string; judging?: unknown } };
};

export type NameRow = {
  id: string;
  name: string | null;
  handle: string | null;
  crew_slug: string | null;
};

export type JudgeView = {
  screen: JudgeScreen;
  battle: Battle | null;
  /** The category a solo stage or audition is on, and the artist on stage in an audition. */
  categoryId: string | null;
  entryId: string | null;
  /** The round the server accepts votes for. */
  round: number;
  /** False once the battle is decided or not started, so the judge sees nothing to tap. */
  open: boolean;
  timerEndsAt: number | null;
  timerPausedLeft: number | null;
  timerTotal: number;
  turnSeconds: number;
};

const screens: readonly string[] = ["waiting", "battle", "timed", "score", "audition", "results"];

export function stageLabel(kind: string, size: number | null) {
  if (kind === "bracket") return size ? `Top ${size}` : "Bracket";
  if (kind === "prelim") return "Prelims";
  if (kind === "smoke") return "Smoke";
  return "Final";
}

const seconds = (judging: unknown, key: string, fallback: number) => {
  const value =
    judging && typeof judging === "object" ? (judging as Record<string, unknown>)[key] : undefined;
  return typeof value === "number" && value > 0 ? Math.round(value) : fallback;
};

function side(row: NameRow | undefined, fallback: string) {
  return {
    name: row?.name ?? fallback,
    note: row?.handle ? `@${row.handle}` : (row?.crew_slug ?? ""),
  };
}

export function toJudgeView(
  live: LiveStateRow | null,
  battle: BattleRow | null,
  names: readonly NameRow[],
): JudgeView {
  const screen = (live && screens.includes(live.screen) ? live.screen : "waiting") as JudgeScreen;
  const byId = new Map(names.map((n) => [n.id, n]));
  const judging = battle?.stages.categories.judging;

  const shown: Battle | null = battle
    ? {
        id: battle.id,
        label: `${battle.stages.categories.name} · ${stageLabel(battle.stages.kind, battle.stages.size)} · Battle ${battle.slot + 1}`,
        a: side(battle.entry_a ? byId.get(battle.entry_a) : undefined, "Side A"),
        b: side(battle.entry_b ? byId.get(battle.entry_b) : undefined, "Side B"),
        rounds: battle.rounds,
      }
    : null;

  return {
    screen,
    battle: shown,
    categoryId: live?.category_id ?? null,
    entryId: live?.entry_id ?? null,
    round: battle?.current_round ?? live?.round ?? 1,
    open: battle?.status === "live",
    timerEndsAt: live?.timer_ends_at ? Date.parse(live.timer_ends_at) : null,
    timerPausedLeft: live?.timer_paused_remaining ?? null,
    timerTotal: seconds(judging, "total_seconds", 300),
    turnSeconds: seconds(judging, "turn_seconds", 30),
  };
}

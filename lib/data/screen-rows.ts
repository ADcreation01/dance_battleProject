// What the projector shows (LIVE-2, LIVE-3), built from public rows only: the live state, the
// event's battles, the closed rounds and, once a round is closed, the judges' votes.
import type { RoundResult, Vote } from "@/lib/battle/run";
import type { StageShow } from "@/lib/screen/stage-show";
import { toChampionData, type ChampionData, type EntryLabel } from "@/lib/screen/champion";
import type { FlowBattleRow, FlowRoundRow } from "./flow-rows";
import { toQueue, type QueueBattleRow, type RoundRow } from "./control-rows";
import { toJudgeView, type JudgeView, type LiveStateRow, type NameRow } from "./judge-rows";

export type VoteRow = { judge_id: string; round: number; choice: string };
export type JudgeName = { id: string; name: string | null };

export type ScreenData = {
  view: JudgeView;
  /** Result of each closed round of the battle on stage, in order. */
  results: RoundResult[];
  /** One entry per judge who voted, once the current round is closed. Otherwise null. */
  revealed: { name: string; vote: Vote }[] | null;
  /** Name of the winner when the battle is decided. */
  winner: string | null;
  upNext: { title: string; note: string } | null;
  /** The bracket of the stage on stage, and the champion once its final is decided. */
  bracket: ChampionData | null;
  /** The audition or solo stage on stage. Filled in by fetchScreen, which reads it separately. */
  stage: StageShow | null;
};

const isVote = (value: string): value is Vote => value === "a" || value === "b" || value === "tie";

/**
 * The bracket stage the projector's bracket view is about: the one the battle on stage belongs to,
 * else the one of the category the host picked, else the latest bracket that has a result.
 */
export function pickBracketStage(
  live: LiveStateRow | null,
  battles: readonly QueueBattleRow[],
  current: QueueBattleRow | null,
): string | null {
  const brackets = battles.filter((b) => b.stages.kind === "bracket" && b.stage_id);
  if (current?.stages.kind === "bracket" && current.stage_id) return current.stage_id;
  const ofCategory = live?.category_id
    ? brackets.find((b) => b.stages.categories.id === live.category_id)
    : undefined;
  if (ofCategory) return ofCategory.stage_id ?? null;
  const decided = brackets
    .filter((b) => b.status === "decided")
    .sort((x, y) => y.stages.position - x.stages.position);
  return decided[0]?.stage_id ?? null;
}

export function toScreenData(
  live: LiveStateRow | null,
  battles: readonly QueueBattleRow[],
  names: readonly NameRow[],
  rounds: readonly RoundRow[],
  votes: readonly VoteRow[],
  judges: readonly JudgeName[],
  /** Closed rounds of every battle of the bracket stage from pickBracketStage. */
  stageRounds: readonly FlowRoundRow[] = [],
): ScreenData {
  const current = battles.find((b) => b.id === live?.battle_id) ?? null;
  const view = toJudgeView(live, current, names);

  // Rounds are numbered from 1; a gap would shift every pip, so stop at the first missing round.
  const results: RoundResult[] = [];
  for (const row of [...rounds].sort((a, b) => a.round - b.round)) {
    if (row.round !== results.length + 1) break;
    results.push(row.result as RoundResult);
  }

  const judgeName = new Map(judges.map((j) => [j.id, j.name ?? "Judge"]));
  const shownRound = view.round;
  const revealed =
    current?.reveal || current?.status === "decided"
      ? votes
          .filter((v) => v.round === shownRound && isVote(v.choice))
          .map((v) => ({ name: judgeName.get(v.judge_id) ?? "Judge", vote: v.choice as Vote }))
      : null;

  const queue = toQueue(battles, names);
  const done = queue.find((b) => b.id === current?.id);
  const winner =
    done?.status === "decided" ? (done.winnerId === done.a.id ? done.a.name : done.b.name) : null;
  const next = queue.find(
    (b) => b.status === "pending" && b.a.id && b.b.id && b.id !== current?.id,
  );

  const stageId = pickBracketStage(live, battles, current);
  const stageBattles = battles.filter((b) => b.stage_id === stageId);
  const first = stageBattles[0];
  let bracket: ChampionData | null = null;
  if (stageId && first) {
    const entries = new Map<string, EntryLabel>(
      names.map((n) => [
        n.id,
        { name: n.name ?? "Unknown", note: n.handle ? `@${n.handle}` : (n.crew_slug ?? "") },
      ]),
    );
    const prizes =
      first.stages.categories.judging && typeof first.stages.categories.judging === "object"
        ? (first.stages.categories.judging as { prizes?: unknown }).prizes
        : undefined;
    const prize = Array.isArray(prizes) && typeof prizes[0] === "string" ? prizes[0].trim() : "";
    bracket = toChampionData({
      category: first.stages.categories.name,
      size: first.stages.size ?? stageBattles.length + 1,
      battles: stageBattles.map<FlowBattleRow>((b) => ({
        id: b.id,
        stage_id: stageId,
        slot: b.slot,
        entry_a: b.entry_a,
        entry_b: b.entry_b,
        status: b.status,
        winner: b.winner,
      })),
      rounds: stageRounds,
      entries,
      prize: prize || null,
    });
  }

  return {
    view,
    results,
    revealed,
    winner,
    upNext: next ? { title: next.title, note: next.label } : null,
    bracket,
    stage: null,
  };
}

// What the projector shows (LIVE-2, LIVE-3), built from public rows only: the live state, the
// event's battles, the closed rounds and, once a round is closed, the judges' votes.
import type { RoundResult, Vote } from "@/lib/battle/run";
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
};

const isVote = (value: string): value is Vote => value === "a" || value === "b" || value === "tie";

export function toScreenData(
  live: LiveStateRow | null,
  battles: readonly QueueBattleRow[],
  names: readonly NameRow[],
  rounds: readonly RoundRow[],
  votes: readonly VoteRow[],
  judges: readonly JudgeName[],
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

  return {
    view,
    results,
    revealed,
    winner,
    upNext: next ? { title: next.title, note: next.label } : null,
  };
}

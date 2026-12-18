// LIVE-2, AUD-1, STG-4: what the projector shows for an audition or a solo stage, from public rows
// only. The artist on stage is the one live_state points at. The running order and the scores are
// private, so they are never part of this: a solo stage shows placements only after the organizer
// publishes them (category_results returns nothing before that).
import { performanceSeconds } from "@/lib/data/stage-rows";

export type StageMode = "audition" | "score";
export type Placement = { place: number; name: string; tied: boolean; total: number | null };
export type StageShow = {
  mode: StageMode;
  category: string;
  /** Time each artist gets on stage. */
  seconds: number;
  /** Approved artists in the category. */
  total: number;
  /** The artist the host called, for an audition. */
  onStage: { name: string; note: string } | null;
  /** Published placements of a solo stage, best first. Empty until published. */
  placements: readonly Placement[];
};

export type StageEntry = {
  id: string;
  name: string | null;
  handle: string | null;
  crew_slug: string | null;
};
export type RankingRow = {
  name: string | null;
  place: number;
  tied: boolean;
  total: number | null;
};

/** The leaderboard on the projector is a short list: the podium and a few more. */
export const MAX_PLACEMENTS = 8;

export function toStageShow(input: {
  mode: StageMode;
  category: { name: string; judging: unknown };
  entries: readonly StageEntry[];
  entryId: string | null;
  ranking: readonly RankingRow[];
}): StageShow {
  const on = input.entryId ? input.entries.find((e) => e.id === input.entryId) : undefined;
  return {
    mode: input.mode,
    category: input.category.name,
    seconds: performanceSeconds(input.category.judging),
    total: input.entries.length,
    onStage:
      input.mode === "audition" && on
        ? { name: on.name ?? "Artist", note: on.handle ? `@${on.handle}` : (on.crew_slug ?? "") }
        : null,
    placements:
      input.mode === "score"
        ? [...input.ranking]
            .sort((a, b) => a.place - b.place)
            .slice(0, MAX_PLACEMENTS)
            .map((r) => ({
              place: r.place,
              name: r.name ?? "Unknown",
              tied: r.tied,
              total: r.total,
            }))
        : [],
  };
}

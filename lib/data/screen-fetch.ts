// What the projector and the public live page read (LIVE-2, SHR-2): public rows only, through the
// anonymous key. Free of "use client" so the server can use it too.
import type { Db } from "@/lib/supabase/client";
import type { QueueBattleRow } from "./control-rows";
import type { LiveStateRow, NameRow } from "./judge-rows";
import { toStageShow, type StageShow } from "@/lib/screen/stage-show";
import { pickBracketStage, toScreenData, type ScreenData } from "./screen-rows";

const COLUMNS =
  "id, slot, rounds, current_round, status, reveal, entry_a, entry_b, winner, walkover, stage_id, stages!inner(kind, size, position, categories!inner(id, name, event_id, judging))";

export async function fetchScreen(db: Db, eventId: string): Promise<ScreenData> {
  const [live, battles] = await Promise.all([
    db
      .from("live_state")
      .select(
        "screen, round, battle_id, category_id, entry_id, timer_ends_at, timer_paused_remaining",
      )
      .eq("event_id", eventId)
      .maybeSingle(),
    db.from("battles").select(COLUMNS).eq("stages.categories.event_id", eventId),
  ]);
  if (live.error) throw live.error;
  if (battles.error) throw battles.error;
  const rows = (battles.data ?? []) as unknown as QueueBattleRow[];

  const ids = [
    ...new Set(rows.flatMap((r) => [r.entry_a, r.entry_b]).filter((x): x is string => !!x)),
  ];
  const names: NameRow[] = ids.length
    ? (
        (await db.from("public_entries").select("id, name, handle, crew_slug").in("id", ids))
          .data ?? []
      ).map((n) => ({ id: n.id ?? "", name: n.name, handle: n.handle, crew_slug: n.crew_slug }))
    : [];

  const currentId = live.data?.battle_id ?? null;
  const current = rows.find((r) => r.id === currentId);
  const [rounds, votes] = currentId
    ? await Promise.all([
        db
          .from("battle_rounds")
          .select("round, a_votes, b_votes, tie_votes, result")
          .eq("battle_id", currentId),
        current?.reveal || current?.status === "decided"
          ? db.from("votes").select("judge_id, round, choice").eq("battle_id", currentId)
          : Promise.resolve({ data: [], error: null }),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
      ];
  if (rounds.error) throw rounds.error;
  if (votes.error) throw votes.error;

  const judgeIds = [...new Set((votes.data ?? []).map((v) => v.judge_id))];
  const judges = judgeIds.length
    ? ((await db.from("profiles").select("id, name").in("id", judgeIds)).data ?? [])
    : [];

  // The bracket picture needs the closed rounds of every battle in the stage, not just this one.
  const stageId = pickBracketStage(live.data as LiveStateRow | null, rows, current ?? null);
  const stageBattleIds = rows.filter((r) => r.stage_id === stageId).map((r) => r.id);
  const stageRounds = stageBattleIds.length
    ? await db.from("battle_rounds").select("battle_id, result").in("battle_id", stageBattleIds)
    : { data: [], error: null };
  if (stageRounds.error) throw stageRounds.error;

  const data = toScreenData(
    live.data as LiveStateRow | null,
    rows,
    names,
    rounds.data ?? [],
    votes.data ?? [],
    judges,
    stageRounds.data ?? [],
  );
  return { ...data, stage: await fetchStageShow(db, live.data as LiveStateRow | null) };
}

/** An audition or solo stage is on: the artist on stage, the clock length and any published placements. */
async function fetchStageShow(db: Db, live: LiveStateRow | null): Promise<StageShow | null> {
  const mode = live?.screen === "audition" || live?.screen === "score" ? live.screen : null;
  if (!live || !mode || !live.category_id) return null;
  const [category, entries, ranking] = await Promise.all([
    db.from("categories").select("name, judging").eq("id", live.category_id).maybeSingle(),
    db
      .from("public_entries")
      .select("id, name, handle, crew_slug")
      .eq("category_id", live.category_id)
      .eq("status", "approved"),
    mode === "score"
      ? db.rpc("category_results", { p_category: live.category_id })
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (category.error) throw category.error;
  if (entries.error) throw entries.error;
  if (!category.data) return null;
  return toStageShow({
    mode,
    category: category.data,
    entries: (entries.data ?? []).map((e) => ({
      id: e.id ?? "",
      name: e.name,
      handle: e.handle,
      crew_slug: e.crew_slug,
    })),
    entryId: live.entry_id ?? null,
    // Nothing is published yet, or it cannot be read: the screen then says the judges are scoring.
    ranking: ranking.error
      ? []
      : (ranking.data ?? []).map((r) => ({
          name: r.name,
          place: r.place,
          tied: r.tied,
          total: r.total,
        })),
  });
}

// What the projector and the public live page read (LIVE-2, SHR-2): public rows only, through the
// anonymous key. Free of "use client" so the server can use it too.
import type { Db } from "@/lib/supabase/client";
import type { QueueBattleRow } from "./control-rows";
import type { LiveStateRow, NameRow } from "./judge-rows";
import { toScreenData, type ScreenData } from "./screen-rows";

const COLUMNS =
  "id, slot, rounds, current_round, status, reveal, entry_a, entry_b, winner, walkover, stages!inner(kind, size, position, categories!inner(name, event_id, judging))";

export async function fetchScreen(db: Db, eventId: string): Promise<ScreenData> {
  const [live, battles] = await Promise.all([
    db
      .from("live_state")
      .select("screen, round, battle_id, category_id, timer_ends_at, timer_paused_remaining")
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

  return toScreenData(
    live.data as LiveStateRow | null,
    rows,
    names,
    rounds.data ?? [],
    votes.data ?? [],
    judges,
  );
}

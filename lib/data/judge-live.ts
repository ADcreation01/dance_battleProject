"use client";

// The judge's view of the show (JDG-2): follows `live_state` and the battle it points at.
// Realtime pushes changes; a 5 second refresh covers a dropped socket, and it also runs when the
// phone comes back online or the tab becomes visible again. Votes are never read here.
import { useEffect, useState } from "react";
import type { Db } from "@/lib/supabase/client";
import { getSupabase } from "@/lib/supabase/client";
import { toJudgeView, type BattleRow, type JudgeView, type LiveStateRow } from "./judge-rows";

export type JudgeLive =
  { status: "loading" } | { status: "error" } | { status: "ready"; view: JudgeView };

const BATTLE_COLUMNS =
  "id, slot, rounds, current_round, status, reveal, entry_a, entry_b, stages(kind, size, categories(name, judging))";

export async function fetchJudgeView(db: Db, eventId: string): Promise<JudgeView> {
  const { data: live, error } = await db
    .from("live_state")
    .select(
      "screen, round, battle_id, category_id, entry_id, timer_ends_at, timer_paused_remaining",
    )
    .eq("event_id", eventId)
    .maybeSingle();
  if (error) throw error;
  if (!live?.battle_id) return toJudgeView(live as LiveStateRow | null, null, []);

  const { data: battle, error: battleError } = await db
    .from("battles")
    .select(BATTLE_COLUMNS)
    .eq("id", live.battle_id)
    .maybeSingle();
  if (battleError) throw battleError;
  const row = battle as unknown as BattleRow | null;
  const ids = [row?.entry_a, row?.entry_b].filter((id): id is string => Boolean(id));
  const { data: names, error: namesError } = ids.length
    ? await db.from("public_entries").select("id, name, handle, crew_slug").in("id", ids)
    : { data: [], error: null };
  if (namesError) throw namesError;
  return toJudgeView(
    live as LiveStateRow,
    row,
    (names ?? []).map((n) => ({
      id: n.id ?? "",
      name: n.name,
      handle: n.handle,
      crew_slug: n.crew_slug,
    })),
  );
}

export function useJudgeLive(eventId: string): JudgeLive {
  const [state, setState] = useState<JudgeLive>({ status: "loading" });

  useEffect(() => {
    let stopped = false;
    let teardown = () => {};

    const load = async () => {
      try {
        const view = await fetchJudgeView(await getSupabase(), eventId);
        if (!stopped) setState({ status: "ready", view });
      } catch {
        // Keep showing the last good screen if the network drops.
        if (!stopped)
          setState((current) => (current.status === "ready" ? current : { status: "error" }));
      }
    };

    void load();
    void getSupabase().then((db) => {
      if (stopped) return;
      const channel = db
        .channel(`judge:${eventId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "live_state", filter: `event_id=eq.${eventId}` },
          () => void load(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "battles" },
          () => void load(),
        )
        .subscribe();
      teardown = () => void db.removeChannel(channel);
    });

    const timer = setInterval(() => void load(), 5000);
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      teardown();
    };
  }, [eventId]);

  return state;
}

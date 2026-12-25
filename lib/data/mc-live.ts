"use client";

// LIVE-5: the MC page on the database. Reads what the control screen reads (live state, battles,
// the running order of each stage) and runs a move as the same database functions control uses.
// Nothing here is trusted: a wrong role gets an error from the database and the page shows it.
// Realtime is for this page alone, with a 3 s poll for the vote count, like the control screen.
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase, type Db } from "@/lib/supabase/client";
import { toProgress } from "./control-rows";
import {
  toMcInput,
  toScoring,
  type McBattleRow,
  type McCategoryRow,
  type McLiveRow,
  type McQueueRow,
  type McRoundRow,
  type McStageRow,
} from "@/lib/mc/rows";
import type { McInput, McScoring, McStep } from "@/lib/mc/run";

export type McData = { input: McInput; timerEndsAt: number | null; timerPausedLeft: number | null };

export type McState =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: McData };

async function fetchMc(db: Db, eventId: string): Promise<McData> {
  const [live, categories] = await Promise.all([
    db
      .from("live_state")
      .select("screen, battle_id, category_id, entry_id, timer_ends_at, timer_paused_remaining")
      .eq("event_id", eventId)
      .maybeSingle(),
    db
      .from("categories")
      .select("id, name, position, format, judging")
      .eq("event_id", eventId)
      .order("position"),
  ]);
  if (live.error) throw live.error;
  if (categories.error) throw categories.error;
  const cats = (categories.data ?? []) as unknown as McCategoryRow[];
  if (cats.length === 0) {
    return {
      input: toMcInput({
        categories: [],
        stages: [],
        battles: [],
        rounds: [],
        names: new Map(),
        queues: {},
        live: null,
        progress: null,
      }),
      timerEndsAt: null,
      timerPausedLeft: null,
    };
  }

  const stageRes = await db
    .from("stages")
    .select("id, category_id, kind, position, status")
    .in(
      "category_id",
      cats.map((c) => c.id),
    );
  if (stageRes.error) throw stageRes.error;
  const stages = (stageRes.data ?? []) as McStageRow[];
  const stageIds = stages.map((s) => s.id);

  const battleRes = stageIds.length
    ? await db
        .from("battles")
        .select(
          "id, stage_id, slot, rounds, current_round, status, reveal, entry_a, entry_b, winner, walkover",
        )
        .in("stage_id", stageIds)
    : { data: [], error: null };
  if (battleRes.error) throw battleRes.error;
  const battles = (battleRes.data ?? []) as McBattleRow[];

  const battleIds = battles.map((b) => b.id);
  const entryIds = [
    ...new Set(battles.flatMap((b) => [b.entry_a, b.entry_b]).filter((x): x is string => !!x)),
  ];
  const currentId = live.data?.battle_id ?? null;
  const withBattles = new Set(battles.map((b) => b.stage_id));
  const queueStages = stages.filter((s) => s.kind !== "bracket" && !withBattles.has(s.id));

  // A solo stage that is open: how many judges have scored, so the MC knows when to close it.
  const scoringStages = queueStages.filter((s) => s.status === "live");

  const [rounds, names, queues, progress, scored] = await Promise.all([
    battleIds.length
      ? db.from("battle_rounds").select("battle_id, round, result").in("battle_id", battleIds)
      : Promise.resolve({ data: [] as McRoundRow[], error: null }),
    entryIds.length
      ? db.from("public_entries").select("id, name").in("id", entryIds)
      : Promise.resolve({ data: [] as { id: string | null; name: string | null }[], error: null }),
    Promise.all(
      queueStages.map(async (s) => [s.id, await db.rpc("stage_queue", { p_stage: s.id })] as const),
    ),
    currentId ? db.rpc("battle_progress", { p_battle: currentId }) : Promise.resolve(null),
    Promise.all(
      scoringStages.map(
        async (s) => [s.id, await db.rpc("stage_progress", { p_stage: s.id })] as const,
      ),
    ),
  ]);
  if (rounds.error) throw rounds.error;

  const queueMap: Record<string, McQueueRow[]> = {};
  for (const [stageId, res] of queues) queueMap[stageId] = (res.data ?? []) as McQueueRow[];

  const scoring: Record<string, McScoring> = {};
  for (const [stageId, res] of scored) {
    const counts = res.error ? null : toScoring(res.data);
    if (counts) scoring[stageId] = counts;
  }

  const input = toMcInput({
    categories: cats,
    stages,
    battles,
    rounds: (rounds.data ?? []) as McRoundRow[],
    names: new Map((names.data ?? []).map((n) => [n.id ?? "", n.name ?? "Unknown"])),
    queues: queueMap,
    live: (live.data as McLiveRow) ?? null,
    progress: progress && !progress.error ? toProgress(progress.data) : null,
    scoring,
  });
  return {
    input,
    timerEndsAt: live.data?.timer_ends_at ? Date.parse(live.data.timer_ends_at) : null,
    timerPausedLeft: live.data?.timer_paused_remaining ?? null,
  };
}

type Outcome = { error: { message: string } | null };

/** One step of a move, as the database function the control screen would call. */
async function runStep(db: Db, eventId: string, step: McStep): Promise<Outcome> {
  const patch = (p: Record<string, string | number | null>) =>
    db.rpc("set_live_state", { p_event: eventId, p_patch: p });
  switch (step.rpc) {
    case "start_battle":
      return db.rpc("start_battle", { p_battle: step.battle });
    case "close_round":
      return db.rpc("close_round", { p_battle: step.battle });
    case "next_round":
      return db.rpc("next_round", { p_battle: step.battle });
    case "decide_battle":
      return db.rpc("decide_battle", { p_battle: step.battle, p_winner: step.winner });
    case "call_next_audition":
      return db.rpc("call_next_audition", { p_stage: step.stage });
    case "mark_no_show":
      return db.rpc("mark_no_show", { p_entry: step.entry });
    case "mark_absent":
      return db.rpc("mark_absent", { p_entry: step.entry });
    case "open_stage": {
      const opened = await db.rpc("set_stage_status", { p_stage: step.stage, p_status: "live" });
      if (opened.error) return opened;
      return patch({
        screen: step.mode,
        category_id: step.category,
        battle_id: null,
        entry_id: null,
        timer_ends_at: null,
        timer_paused_remaining: null,
      });
    }
    case "close_stage": {
      const closed = await db.rpc("set_stage_status", { p_stage: step.stage, p_status: "done" });
      if (closed.error) return closed;
      return patch({ screen: "waiting", entry_id: null, timer_ends_at: null });
    }
  }
}

export function useMcLive(eventId: string): {
  state: McState;
  busy: boolean;
  /** What the database said when the last move was refused. */
  error: string;
  /** Runs the steps one after the other and stops at the first one the database refuses. */
  perform: (steps: readonly McStep[]) => Promise<void>;
} {
  const [state, setState] = useState<McState>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const refresh = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let stopped = false;
    let teardown = () => {};
    const load = async () => {
      try {
        const data = await fetchMc(await getSupabase(), eventId);
        if (!stopped) setState({ status: "ready", data });
      } catch {
        if (!stopped) setState((s) => (s.status === "ready" ? s : { status: "error" }));
      }
    };
    refresh.current = load;
    void load();
    void getSupabase().then((db) => {
      if (stopped) return;
      const channel = db
        .channel(`mc:${eventId}`)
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
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "battle_rounds" },
          () => void load(),
        )
        .subscribe();
      teardown = () => void db.removeChannel(channel);
    });
    // Votes are not pushed (nobody may see them early), so the "2 of 3 in" count is polled, and so
    // is the running order of a stage, which changes without a live-state event.
    const timer = setInterval(() => void load(), 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
      teardown();
    };
  }, [eventId]);

  const perform = useCallback(
    async (steps: readonly McStep[]) => {
      setBusy(true);
      setError("");
      try {
        const db = await getSupabase();
        for (const step of steps) {
          const { error: failure } = await runStep(db, eventId, step);
          if (failure) {
            setError(failure.message);
            break;
          }
        }
      } catch {
        setError("We could not reach the server. Check your connection and try again.");
      }
      await refresh.current();
      setBusy(false);
    },
    [eventId],
  );

  return { state, busy, error, perform };
}

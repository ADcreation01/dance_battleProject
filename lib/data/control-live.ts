"use client";

// The run-of-show screen on the database (LIVE-1). Reads the event's battles and the live state,
// and runs the show through the database functions, which check that the caller is the organizer
// team or host. Nothing here is trusted: a wrong role gets an error and the screen shows it.
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase, type Db } from "@/lib/supabase/client";
import {
  toProgress,
  toQueue,
  type ControlBattle,
  type Progress,
  type QueueBattleRow,
  type RoundRow,
} from "./control-rows";
import {
  pickStage,
  toControlStages,
  type ControlStage,
  type ControlStageRow,
  type QueueRow,
} from "./stage-rows";

export type ControlScreen = "waiting" | "battle" | "timed" | "score" | "audition" | "results";

export type ControlData = {
  screen: string;
  currentId: string | null;
  queue: ControlBattle[];
  /** Closed rounds of the battle on stage. */
  rounds: RoundRow[];
  progress: Progress | null;
  timerEndsAt: number | null;
  timerPausedLeft: number | null;
  /** From the category's judging settings. */
  timerTotal: number;
  /** Solo stages and auditions of the event, and what is on now. */
  stages: ControlStage[];
  categoryId: string | null;
  entryId: string | null;
  /** The running order of the stage that is on, for an audition. */
  stageQueue: QueueRow[];
  /** Judges who have decided on the artist on stage, and how many judges there are. */
  decided: number;
  judges: number;
};

export type ControlState =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: ControlData };

const COLUMNS =
  "id, slot, rounds, current_round, status, reveal, entry_a, entry_b, winner, walkover, stages!inner(kind, size, position, categories!inner(name, event_id, judging))";

async function fetchControl(db: Db, eventId: string): Promise<ControlData> {
  const [live, battles] = await Promise.all([
    db
      .from("live_state")
      .select("screen, battle_id, category_id, entry_id, timer_ends_at, timer_paused_remaining")
      .eq("event_id", eventId)
      .maybeSingle(),
    db.from("battles").select(COLUMNS).eq("stages.categories.event_id", eventId),
  ]);
  if (live.error) throw live.error;
  if (battles.error) throw battles.error;

  const rows = (battles.data ?? []) as unknown as (QueueBattleRow & {
    stages: { categories: { judging: unknown } };
  })[];
  const ids = [
    ...new Set(rows.flatMap((r) => [r.entry_a, r.entry_b]).filter((x): x is string => !!x)),
  ];
  const names = ids.length
    ? ((await db.from("public_entries").select("id, name, handle, crew_slug").in("id", ids)).data ??
      [])
    : [];
  const queue = toQueue(
    rows,
    names.map((n) => ({ id: n.id ?? "", name: n.name, handle: n.handle, crew_slug: n.crew_slug })),
  );

  const currentId = live.data?.battle_id ?? null;
  let rounds: RoundRow[] = [];
  let progress: Progress | null = null;
  if (currentId) {
    const [r, p] = await Promise.all([
      db
        .from("battle_rounds")
        .select("round, a_votes, b_votes, tie_votes, result")
        .eq("battle_id", currentId)
        .order("round"),
      db.rpc("battle_progress", { p_battle: currentId }),
    ]);
    rounds = r.data ?? [];
    progress = p.error ? null : toProgress(p.data);
  }

  const [stageRows, judgeCount] = await Promise.all([
    db
      .from("stages")
      .select("id, kind, position, status, categories!inner(id, name, format, event_id, judging)")
      .eq("categories.event_id", eventId)
      .neq("kind", "bracket"),
    db
      .from("event_staff")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "active")
      .in("role", ["judge", "head_judge"]),
  ]);
  if (stageRows.error) throw stageRows.error;
  const stages = toControlStages((stageRows.data ?? []) as unknown as ControlStageRow[]);
  const categoryId = live.data?.category_id ?? null;
  const entryId = live.data?.entry_id ?? null;
  const active = pickStage(
    (stageRows.data ?? [])
      .filter((s) => (s as unknown as ControlStageRow).categories.id === categoryId)
      .map((s) => ({ id: s.id, kind: s.kind, position: s.position, status: s.status })),
  );
  let stageQueue: QueueRow[] = [];
  let decided = 0;
  if (active && (live.data?.screen === "audition" || live.data?.screen === "score")) {
    const queue = await db.rpc("stage_queue", { p_stage: active.id });
    stageQueue = (queue.data ?? []) as QueueRow[];
    if (entryId) {
      const d = await db
        .from("audition_decisions")
        .select("judge_id")
        .eq("stage_id", active.id)
        .eq("entry_id", entryId);
      decided = new Set((d.data ?? []).map((x) => x.judge_id)).size;
    }
  }

  const judging = rows.find((r) => r.id === currentId)?.stages.categories.judging;
  const total =
    judging && typeof judging === "object"
      ? Number((judging as Record<string, unknown>).total_seconds)
      : NaN;

  return {
    screen: live.data?.screen ?? "waiting",
    currentId,
    queue,
    rounds,
    progress,
    timerEndsAt: live.data?.timer_ends_at ? Date.parse(live.data.timer_ends_at) : null,
    timerPausedLeft: live.data?.timer_paused_remaining ?? null,
    timerTotal: total > 0 ? Math.round(total) : 300,
    stages,
    categoryId,
    entryId,
    stageQueue,
    decided,
    judges: judgeCount.count ?? 0,
  };
}

export type ControlActions = {
  busy: boolean;
  /** Opens a solo stage or audition: judges' phones switch to it. */
  openStage: (stage: ControlStage) => Promise<void>;
  closeStage: (stage: ControlStage) => Promise<void>;
  callNext: (stageId: string) => Promise<void>;
  markAbsent: (entryId: string) => Promise<void>;
  reinstate: (entryId: string) => Promise<void>;
  start: (battleId: string, screen?: ControlScreen) => Promise<void>;
  setScreen: (screen: ControlScreen) => Promise<void>;
  closeRound: () => Promise<void>;
  nextRound: () => Promise<void>;
  decide: (winnerEntryId: string) => Promise<void>;
  noShow: (entryId: string) => Promise<void>;
  /** Starts the clock on the projector. A timed battle uses "timed"; a bracket round "battle". */
  startClock: (seconds: number, screen?: "timed" | "battle") => Promise<void>;
  pauseClock: (secondsLeft: number) => Promise<void>;
  resumeClock: (secondsLeft: number) => Promise<void>;
  resetClock: () => Promise<void>;
};

export function useControlLive(eventId: string): {
  state: ControlState;
  actions: ControlActions;
  /** What the database said when the last action was refused, for the screen to show. */
  error: string;
} {
  const [state, setState] = useState<ControlState>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const refresh = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let stopped = false;
    let teardown = () => {};
    const load = async () => {
      try {
        const data = await fetchControl(await getSupabase(), eventId);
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
        .channel(`control:${eventId}`)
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
    // Votes are not pushed (nobody may see them early), so the "2 of 3 in" count is polled.
    const timer = setInterval(() => void load(), 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
      teardown();
    };
  }, [eventId]);

  const run = useCallback(
    async (job: (db: Db) => PromiseLike<{ error: { message: string } | null }>) => {
      setBusy(true);
      setError("");
      try {
        const { error: failure } = await job(await getSupabase());
        if (failure) setError(failure.message);
      } catch {
        setError("We could not reach the server. Check your connection and try again.");
      }
      await refresh.current();
      setBusy(false);
    },
    [],
  );

  const patch = (p: Record<string, string | number | null>) => (db: Db) =>
    db.rpc("set_live_state", { p_event: eventId, p_patch: p });
  const endsIn = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();

  const actions: ControlActions = {
    busy,
    openStage: (stage) =>
      run(async (db) => {
        const opened = await db.rpc("set_stage_status", { p_stage: stage.id, p_status: "live" });
        if (opened.error) return opened;
        return patch({
          screen: stage.mode,
          category_id: stage.categoryId,
          battle_id: null,
          entry_id: null,
          timer_ends_at: null,
          timer_paused_remaining: null,
        })(db);
      }),
    closeStage: (stage) =>
      run(async (db) => {
        const closed = await db.rpc("set_stage_status", { p_stage: stage.id, p_status: "done" });
        if (closed.error) return closed;
        return patch({ screen: "waiting", entry_id: null, timer_ends_at: null })(db);
      }),
    callNext: (stageId) => run((db) => db.rpc("call_next_audition", { p_stage: stageId })),
    markAbsent: (entryId) => run((db) => db.rpc("mark_absent", { p_entry: entryId })),
    reinstate: (entryId) => run((db) => db.rpc("reinstate_absent", { p_entry: entryId })),
    start: (battleId, screen = "battle") =>
      run(async (db) => {
        const started = await db.rpc("start_battle", { p_battle: battleId });
        if (started.error || screen === "battle") return started;
        return patch({ screen })(db);
      }),
    setScreen: (screen) => run(patch({ screen })),
    closeRound: () =>
      run((db) => {
        const id = state.status === "ready" ? state.data.currentId : null;
        return db.rpc("close_round", { p_battle: id ?? "" });
      }),
    nextRound: () =>
      run((db) => {
        const id = state.status === "ready" ? state.data.currentId : null;
        return db.rpc("next_round", { p_battle: id ?? "" });
      }),
    decide: (winner) =>
      run((db) => {
        const id = state.status === "ready" ? state.data.currentId : null;
        return db.rpc("decide_battle", { p_battle: id ?? "", p_winner: winner });
      }),
    noShow: (entryId) => run((db) => db.rpc("mark_no_show", { p_entry: entryId })),
    startClock: (seconds, screen = "timed") =>
      run(patch({ screen, timer_ends_at: endsIn(seconds), timer_paused_remaining: null })),
    pauseClock: (left) => run(patch({ timer_paused_remaining: left, timer_ends_at: null })),
    resumeClock: (left) =>
      run(patch({ timer_ends_at: endsIn(left), timer_paused_remaining: null })),
    resetClock: () => run(patch({ timer_ends_at: null, timer_paused_remaining: null })),
  };
  return { state, actions, error };
}

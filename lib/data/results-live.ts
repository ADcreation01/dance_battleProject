"use client";

// The organizer's results (STG-2 to STG-4): every scored category of an event, its ranking from the
// database, each judge's total, penalties, and the publish switch. Refreshed every 5 seconds while
// judges are still scoring.
import { useCallback, useEffect, useState } from "react";
import type { Ranked } from "@/lib/scoring/ranking";
import { getSupabase, type Db } from "@/lib/supabase/client";
import { criteriaOf } from "./stage-rows";
import {
  penaltyNotes,
  resultsStage,
  toPublishMode,
  toRanked,
  type PenaltyRow,
  type PublishMode,
  type RankRow,
  type SheetRow,
} from "./results-rows";

export type ResultsCategory = { id: string; name: string; mode: PublishMode };

export type CategoryResults = {
  categoryId: string;
  name: string;
  mode: PublishMode;
  ranked: Ranked[];
  notes: Record<string, string>;
  /** How many entries are approved, so "3 of 8 scored" can show while judges work. */
  entries: number;
};

export type ResultsData = {
  categories: ResultsCategory[];
  current: CategoryResults | null;
};

export async function fetchResults(
  db: Db,
  eventId: string,
  categoryId: string | null,
): Promise<ResultsData> {
  const cats = await db
    .from("categories")
    .select("id, name, judging, results_mode, position")
    .eq("event_id", eventId)
    .order("position");
  if (cats.error) throw cats.error;
  // Only categories with a score sheet have a ranking. Auditions and battles have their own results.
  const scored = (cats.data ?? []).filter((c) => criteriaOf(c.judging).length > 0);
  const categories = scored.map((c) => ({
    id: c.id,
    name: c.name,
    mode: toPublishMode(c.results_mode),
  }));
  const pick = categories.find((c) => c.id === categoryId) ?? categories[0];
  if (!pick) return { categories, current: null };

  const stages = await db.from("stages").select("id, kind, position").eq("category_id", pick.id);
  if (stages.error) throw stages.error;
  const stage = resultsStage(stages.data ?? []);
  const approved = await db
    .from("entries")
    .select("id", { count: "exact", head: true })
    .eq("category_id", pick.id)
    .eq("status", "approved");
  if (approved.error) throw approved.error;
  if (!stage) {
    return {
      categories,
      current: {
        categoryId: pick.id,
        name: pick.name,
        mode: pick.mode,
        ranked: [],
        notes: {},
        entries: approved.count ?? 0,
      },
    };
  }

  const [ranks, sheets, penalties] = await Promise.all([
    db.rpc("compute_stage_ranking", { p_stage: stage.id }),
    db.rpc("stage_sheets", { p_stage: stage.id }),
    db.from("stage_penalties").select("entry_id, kind, points").eq("stage_id", stage.id),
  ]);
  if (ranks.error) throw ranks.error;
  if (sheets.error) throw sheets.error;
  if (penalties.error) throw penalties.error;
  return {
    categories,
    current: {
      categoryId: pick.id,
      name: pick.name,
      mode: pick.mode,
      ranked: toRanked((ranks.data ?? []) as RankRow[], (sheets.data ?? []) as SheetRow[]),
      notes: penaltyNotes((penalties.data ?? []) as PenaltyRow[]),
      entries: approved.count ?? 0,
    },
  };
}

export type ResultsState =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: ResultsData };

export function useResultsLive(eventId: string) {
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [state, setState] = useState<{ key: string; value: ResultsState } | null>(null);
  const [tick, setTick] = useState(0);
  const key = `${eventId}:${categoryId}`;

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      try {
        const data = await fetchResults(await getSupabase(), eventId, categoryId);
        if (!stopped) setState({ key, value: { status: "ready", data } });
      } catch {
        if (!stopped) setState((s) => (s?.key === key ? s : { key, value: { status: "error" } }));
      }
    };
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [eventId, categoryId, key, tick]);

  /** Sets what the public sees: a mode to publish, or "none" to hide the results again. */
  const setMode = useCallback(async (id: string, mode: PublishMode) => {
    const db = await getSupabase();
    const { error } = await db.from("categories").update({ results_mode: mode }).eq("id", id);
    if (error) throw error;
    setTick((n) => n + 1);
  }, []);

  const value: ResultsState = state?.key === key ? state.value : { status: "loading" };
  return { state: value, select: setCategoryId, setMode };
}

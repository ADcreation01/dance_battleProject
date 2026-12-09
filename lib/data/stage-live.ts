"use client";

// A judge's view of a solo stage or an audition (JDG-4, AUD-2): the score sheet, the running
// order and what this judge has already sent. Refreshed every 3 seconds, because the running
// order changes when the host calls the next artist and entries are not pushed over Realtime.
import { useEffect, useState } from "react";
import type { AuditionQueue } from "@/lib/battle/queue";
import type { Artist } from "@/lib/mock/judging";
import type { Criterion } from "@/lib/scoring/total";
import { getSupabase, type Db } from "@/lib/supabase/client";
import {
  criteriaOf,
  methodOf,
  performanceSeconds,
  pickStage,
  toAuditionQueue,
  type DecisionMethod,
  type MyDecision,
  type QueueRow,
} from "./stage-rows";

export type JudgeStageData = {
  stageId: string;
  categoryName: string;
  open: boolean;
  criteria: Criterion[];
  method: DecisionMethod;
  seconds: number;
  queue: AuditionQueue;
  artists: Artist[];
  /** Entries this judge has already scored. */
  scored: string[];
  /** This judge's own audition decisions. */
  decisions: MyDecision[];
};

export type JudgeStage =
  | { status: "loading" }
  | { status: "none" }
  | { status: "error" }
  | { status: "ready"; data: JudgeStageData };

export async function fetchJudgeStage(
  db: Db,
  categoryId: string,
  userId: string,
): Promise<JudgeStageData | null> {
  const [category, stages] = await Promise.all([
    db.from("categories").select("name, judging").eq("id", categoryId).maybeSingle(),
    db.from("stages").select("id, kind, position, status").eq("category_id", categoryId),
  ]);
  if (category.error) throw category.error;
  if (stages.error) throw stages.error;
  const stage = pickStage(stages.data ?? []);
  if (!category.data || !stage) return null;

  const [queue, scores, decisions] = await Promise.all([
    db.rpc("stage_queue", { p_stage: stage.id }),
    db.from("scores").select("entry_id").eq("stage_id", stage.id).eq("judge_id", userId),
    db
      .from("audition_decisions")
      .select("entry_id, decision, points, rank_position")
      .eq("stage_id", stage.id)
      .eq("judge_id", userId),
  ]);
  if (queue.error) throw queue.error;
  if (scores.error) throw scores.error;
  if (decisions.error) throw decisions.error;

  const built = toAuditionQueue((queue.data ?? []) as QueueRow[]);
  const judging = category.data.judging;
  return {
    stageId: stage.id,
    categoryName: category.data.name,
    open: stage.status === "live",
    criteria: criteriaOf(judging),
    method: methodOf(judging),
    seconds: performanceSeconds(judging),
    queue: built.queue,
    artists: built.artists,
    scored: [...new Set((scores.data ?? []).map((s) => s.entry_id))],
    decisions: decisions.data ?? [],
  };
}

export function useJudgeStage(categoryId: string | null, userId: string | null): JudgeStage {
  const [state, setState] = useState<{ key: string; stage: JudgeStage } | null>(null);
  const key = `${categoryId}:${userId}`;

  useEffect(() => {
    if (!categoryId || !userId) return;
    let stopped = false;
    const load = async () => {
      try {
        const data = await fetchJudgeStage(await getSupabase(), categoryId, userId);
        if (!stopped)
          setState({ key, stage: data ? { status: "ready", data } : { status: "none" } });
      } catch {
        // Keep the last good picture if the network drops.
        if (!stopped) setState((s) => (s?.key === key ? s : { key, stage: { status: "error" } }));
      }
    };
    void load();
    const timer = setInterval(() => void load(), 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [categoryId, userId, key]);

  if (!categoryId || !userId) return { status: "none" };
  return state?.key === key ? state.stage : { status: "loading" };
}

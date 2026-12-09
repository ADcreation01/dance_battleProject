"use client";

// Preview only: stands in for the `live_state` row the organizer's control screen sets, and the
// Realtime channel that delivers it to every judge. Step 4 replaces the inside of this file;
// the judge screen keeps reading it through useLiveState().
import { useSyncExternalStore } from "react";
import { callNext, markAbsent, reinstate, type AuditionQueue } from "@/lib/battle/queue";
import type { RoundResult, Vote } from "@/lib/battle/run";
import { auditionQueueSeed, auditionSeconds } from "@/lib/mock/judging";

export type Screen = "waiting" | "battle" | "timed" | "score" | "audition";
export type AuditionMethod = "pass_fail" | "points" | "rank";

export type LiveState = {
  screen: Screen;
  battleIndex: number;
  round: number;
  /** The clock: when it ends (epoch ms), or how many seconds were left when it was paused. */
  timerEndsAt: number | null;
  timerPausedLeft: number | null;
  timerTotal: number;
  turnSeconds: number;
  /** Audition: who is called, who is done, and the clock for the artist on stage. */
  audition: AuditionQueue;
  auditionEndsAt: number | null;
  auditionSeconds: number;
  method: AuditionMethod;
  /**
   * Votes are put here only when the organizer reveals them (BAT-3), so a screen reading this
   * can never show a vote early. `at` is when, so every screen plays the reveal the same way.
   */
  revealed: { round: number; votes: readonly Vote[]; at: number } | null;
  /** Result of each finished round of the current battle. */
  results: readonly RoundResult[];
};

const initial: LiveState = {
  screen: "battle",
  battleIndex: 0,
  round: 1,
  timerEndsAt: null,
  timerPausedLeft: null,
  timerTotal: 20,
  turnSeconds: 5,
  audition: auditionQueueSeed,
  auditionEndsAt: null,
  auditionSeconds,
  method: "pass_fail",
  revealed: null,
  results: [],
};

let state = initial;
let touched = false;
const listeners = new Set<() => void>();

// Preview only: tabs of the same browser share the state, so the control screen in one tab can
// drive the judge screen in another. Step 4 replaces this with Realtime on `live_state`.
const channel = typeof window !== "undefined" ? new BroadcastChannel("bk-live-state") : null;

function emit() {
  listeners.forEach((listener) => listener());
}

channel?.addEventListener("message", (event: MessageEvent) => {
  if (event.data?.type === "state") {
    state = event.data.state as LiveState;
    touched = true;
    emit();
  } else if (event.data?.type === "hello" && touched) {
    channel.postMessage({ type: "state", state });
  }
});
// A tab opened later asks the others for what is on.
channel?.postMessage({ type: "hello" });

export function setLiveState(patch: Partial<LiveState>) {
  state = { ...state, ...patch };
  touched = true;
  channel?.postMessage({ type: "state", state });
  emit();
}

/** Host taps "Call next": the next artist comes up and their clock starts. */
export function callNextArtist() {
  const audition = callNext(state.audition);
  const someone = audition.order.some((id) => audition.status[id] === "stage");
  setLiveState({
    audition,
    auditionEndsAt: someone ? Date.now() + state.auditionSeconds * 1000 : null,
  });
}

export function markArtistAbsent(id: string) {
  const audition = markAbsent(state.audition, id);
  const stillOnStage = audition.order.some((x) => audition.status[x] === "stage");
  setLiveState({ audition, auditionEndsAt: stillOnStage ? state.auditionEndsAt : null });
}

export const reinstateArtist = (id: string) =>
  setLiveState({ audition: reinstate(state.audition, id) });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useLiveState = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );

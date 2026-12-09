"use client";

// Preview only: stands in for the `submit_vote`, `submit_scores` and audition functions until
// step 4. It lets the offline behaviour be tried: switch the network off, vote, switch it on.
import { useSyncExternalStore } from "react";
import type { OutboxItem } from "./outbox";

type State = { online: boolean; received: number; duplicates: number };

let state: State = { online: true, received: 0, duplicates: 0 };
const seen = new Set<string>();
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const setPreviewOnline = (online: boolean) => set({ online });

/** Like the real server: accepts an item once and ignores a repeat of the same clientId. */
export async function previewSend(item: OutboxItem) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  if (!state.online || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    throw new Error("offline");
  }
  if (seen.has(item.clientId)) {
    set({ duplicates: state.duplicates + 1 });
    return;
  }
  seen.add(item.clientId);
  set({ received: state.received + 1 });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const server: State = { online: true, received: 0, duplicates: 0 };

export const usePreviewServer = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => server,
  );

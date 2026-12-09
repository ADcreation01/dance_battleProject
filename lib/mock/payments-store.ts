"use client";

// Preview only: the approval queue lives in this browser tab. Step 4 reads and writes the
// payments table through `approve_payment` and `reject_payment`; callers keep using the hooks.
import { useSyncExternalStore } from "react";
import type { PaymentItem } from "@/lib/payments/review";
import { paymentSeed } from "./organizer";

export type Decided = { item: PaymentItem; decision: "approved" | "rejected"; reason?: string };

type State = { pending: readonly PaymentItem[]; decided: readonly Decided[] };

const initial: State = { pending: paymentSeed, decided: [] };
let state = initial;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const usePayments = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );

function take(id: string): PaymentItem | undefined {
  return state.pending.find((p) => p.id === id);
}

export function approvePayment(id: string) {
  const item = take(id);
  if (!item) return;
  set({
    pending: state.pending.filter((p) => p.id !== id),
    decided: [{ item, decision: "approved" }, ...state.decided],
  });
}

export function rejectPayment(id: string, reason: string) {
  const item = take(id);
  if (!item) return;
  set({
    pending: state.pending.filter((p) => p.id !== id),
    decided: [{ item, decision: "rejected", reason }, ...state.decided],
  });
}

/** Puts the last decision back, for the 3 second undo. */
export function undoDecision(id: string) {
  const found = state.decided.find((d) => d.item.id === id);
  if (!found) return;
  const pending = [...state.pending, found.item].sort(
    (a, b) =>
      paymentSeed.findIndex((p) => p.id === a.id) - paymentSeed.findIndex((p) => p.id === b.id),
  );
  set({ pending, decided: state.decided.filter((d) => d.item.id !== id) });
}

export const resetPayments = () => set(initial);

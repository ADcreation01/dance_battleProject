"use client";

// Preview only: staff, invites and corrections live in this browser tab.
import { useSyncExternalStore } from "react";
import {
  correctionSeed,
  sampleEventCode,
  staffSeed,
  type Correction,
  type LogLine,
  type Member,
  type StaffRole,
} from "./event-staff";

type State = {
  members: readonly Member[];
  corrections: readonly Correction[];
  log: readonly LogLine[];
  code: string;
};

const initial: State = {
  members: staffSeed,
  corrections: correctionSeed,
  log: [],
  code: sampleEventCode,
};
let state = initial;
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useEventStaff = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );

let counter = 100;

export function invite(email: string, role: StaffRole) {
  const clean = email.trim().toLowerCase();
  if (state.members.some((m) => m.email === clean)) return false;
  const name = clean
    .split("@")[0]!
    .replace(/[._]/g, " ")
    .replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase());
  set({
    members: [
      ...state.members,
      { id: `m${++counter}`, name, email: clean, role, status: "invited" },
    ],
  });
  return true;
}

export const removeMember = (id: string) =>
  set({ members: state.members.filter((m) => m.id !== id) });

export const restoreMember = (member: Member, index: number) => {
  const next = [...state.members];
  next.splice(Math.min(index, next.length), 0, member);
  set({ members: next });
};

export const setCode = (code: string) => set({ code });

/** Taken codes across events, so a new one never clashes. The sample has only this event. */
export const takenCodes = (): ReadonlySet<string> => new Set([state.code]);

/** The decision is written to the log with who and when, as JDG-6 asks. */
export function decideCorrection(id: string, decision: "approved" | "rejected", by: string) {
  const item = state.corrections.find((c) => c.id === id);
  if (!item) return;
  set({
    corrections: state.corrections.filter((c) => c.id !== id),
    log: [
      {
        id: `l${++counter}`,
        text: `${by} ${decision} ${item.judge}'s change on ${item.entry} (${item.was} to ${item.now})`,
        at: new Date().toISOString(),
      },
      ...state.log,
    ],
  });
}

export const resetStaff = () => set(initial);

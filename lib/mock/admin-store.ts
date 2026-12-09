"use client";

// Preview only: admin decisions live in this browser tab. Every decision needs a reason that is
// kept, as ADM-1 and ADM-2 ask; step 4 writes it to the audit log through an SQL function.
import { useSyncExternalStore } from "react";
import {
  artistSeed,
  leadSeed,
  moderationSeed,
  organizerSeed,
  type ArtistRequest,
  type LeadRow,
  type LeadStatus,
  type ModerationItem,
  type OrganizerApplication,
  type OrganizerStatus,
} from "./admin-data";

type State = {
  organizers: readonly OrganizerApplication[];
  moderation: readonly ModerationItem[];
  artists: readonly ArtistRequest[];
  leads: readonly LeadRow[];
};

const initial: State = {
  organizers: organizerSeed,
  moderation: moderationSeed,
  artists: artistSeed,
  leads: leadSeed,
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

export const useAdmin = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );

export function decideOrganizer(
  id: string,
  status: Exclude<OrganizerStatus, "pending">,
  reason?: string,
) {
  set({
    organizers: state.organizers.map((o) => (o.id === id ? { ...o, status, reason } : o)),
  });
}

export function setHidden(id: string, hidden: boolean, reason?: string) {
  set({
    moderation: state.moderation.map((m) => (m.id === id ? { ...m, hidden, reason } : m)),
  });
}

export const setVerified = (id: string, verified: boolean) =>
  set({ artists: state.artists.map((a) => (a.id === id ? { ...a, verified } : a)) });

export const setLeadStatus = (id: string, status: LeadStatus) =>
  set({ leads: state.leads.map((l) => (l.id === id ? { ...l, status } : l)) });

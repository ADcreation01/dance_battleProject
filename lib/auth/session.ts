"use client";

// Who is logged in. With Supabase set up (see lib/supabase/env.ts) this is the real login: the email
// code or Google, with roles read from the database. Without it, the app runs in preview mode:
// a sample account picked on this device only. Callers use useSession() either way.
import { useSyncExternalStore } from "react";
import { useJoinedEvents } from "@/lib/judge/joined";
import { findPreviewAccount } from "@/lib/mock/accounts";
import { getSupabase, hasSavedLogin, onAuthChange } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import type { Session } from "./access";
import { loadSession } from "./load-session";

const KEY = "bk-preview-account";
const listeners = new Set<() => void>();
// Used when storage is blocked, for example in some private browsing modes.
let memory = "";

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return memory;
  }
}

function write(value: string) {
  memory = value;
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Kept in memory for this visit.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export type SessionState =
  | { status: "loading"; session: null }
  | { status: "signed-out"; session: null }
  | { status: "signed-in"; session: Session };

function usePreviewSession(): SessionState {
  // null on the server and during hydration, so both render the same thing.
  const id = useSyncExternalStore(subscribe, read, () => null);
  const joined = useJoinedEvents();
  if (id === null) return { status: "loading", session: null };
  const account = findPreviewAccount(id);
  if (!account) return { status: "signed-out", session: null };
  // Joining with an event code makes this account a judge for that event (JDG-1).
  const { session } = account;
  const judgeOf = joined.filter((eventId) => !session.staff.some((s) => s.eventId === eventId));
  return {
    status: "signed-in",
    session: judgeOf.length
      ? {
          ...session,
          staff: [
            ...session.staff,
            ...judgeOf.map((eventId) => ({ eventId, role: "judge" as const })),
          ],
        }
      : session,
  };
}

// ---- Live login (Supabase) ---------------------------------------------------------------------

const loading: SessionState = { status: "loading", session: null };
const signedOut: SessionState = { status: "signed-out", session: null };
let live: SessionState = loading;
let started = false;
let claimedFor: string | null = null;
const liveListeners = new Set<() => void>();

function setLive(next: SessionState) {
  live = next;
  liveListeners.forEach((listener) => listener());
}

/** Reads the login from the browser and the person's roles from the database. */
export async function refreshSession() {
  // A visitor with no saved login is signed out without downloading the Supabase library.
  if (!hasSavedLogin()) {
    claimedFor = null;
    return setLive(signedOut);
  }
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) {
    claimedFor = null;
    setLive(signedOut);
    return;
  }
  try {
    // A judge or staff member invited by email is attached to the event on their first login.
    if (claimedFor !== user.id) {
      claimedFor = user.id;
      await supabase.rpc("claim_invites");
    }
    setLive({ status: "signed-in", session: await loadSession(supabase, user) });
  } catch {
    // Keep what the screen already shows if the network drops; otherwise ask to log in again.
    if (live.status !== "signed-in") setLive(signedOut);
  }
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  // Fires once the library is loaded, for example when the person logs in on the login page.
  onAuthChange((event) => {
    // A token refresh changes nothing the screens show. Do not call Supabase inside this callback.
    if (event !== "TOKEN_REFRESHED") setTimeout(() => void refreshSession(), 0);
  });
  void refreshSession();
}

function subscribeLive(listener: () => void) {
  liveListeners.add(listener);
  start();
  return () => {
    liveListeners.delete(listener);
  };
}

function useLiveSession(): SessionState {
  return useSyncExternalStore(
    subscribeLive,
    () => live,
    () => loading,
  );
}

export const useSession = hasSupabase ? useLiveSession : usePreviewSession;

/** Preview mode only: pick a sample account. */
export const signInAs = (accountId: string) => write(accountId);

export const signOut = hasSupabase
  ? () => void getSupabase().then((db) => db.auth.signOut())
  : () => write("");

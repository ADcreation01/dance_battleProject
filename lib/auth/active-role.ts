"use client";

// The role the person chose last, kept on this device so the role pill shows the same role on every
// page, not only on that role's own screens. It changes what the pill says, never what a role may do:
// access still comes from the account's real roles.
import { useSyncExternalStore } from "react";
import type { RoleViewId } from "./access";

const KEY = "bk-active-role";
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

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Remembers the role for this person, so another account on the same device is not affected. */
export function chooseRole(userId: string, role: RoleViewId) {
  const value = `${userId}:${role}`;
  if (read() === value) return;
  memory = value;
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Kept in memory for this visit.
  }
  listeners.forEach((listener) => listener());
}

/** The role this person chose last, or null if they never chose one. */
export function useChosenRole(userId: string | undefined): RoleViewId | null {
  const stored = useSyncExternalStore(subscribe, read, () => "");
  if (!userId || !stored.startsWith(`${userId}:`)) return null;
  return stored.slice(userId.length + 1) as RoleViewId;
}

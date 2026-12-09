"use client";

// Preview only: remembers which events this phone joined with an event code (JDG-1).
// Step 4 saves the judge role on the account when the code is accepted.
import { useSyncExternalStore } from "react";

const KEY = "bk-joined-events";
const listeners = new Set<() => void>();
let memory = "";

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return memory;
  }
}

export function joinEvent(eventId: string) {
  const ids = new Set(read().split(",").filter(Boolean));
  ids.add(eventId);
  memory = [...ids].join(",");
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {
    // Kept in memory for this visit.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

export const useJoinedEvents = () =>
  useSyncExternalStore(
    subscribe,
    () => read().split(",").filter(Boolean).join(","),
    () => "",
  )
    .split(",")
    .filter(Boolean);

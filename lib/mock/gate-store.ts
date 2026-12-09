"use client";

// Preview only: the gate list lives in this browser tab. In step 4 the list is cached on the
// phone in IndexedDB and scans sync through `check_in`; callers keep using the hooks.
import { useSyncExternalStore } from "react";
import { scan, undoCheckIn, type ScanResult, type Ticket } from "@/lib/tickets/check-in";
import { gateEventCode, gateTickets } from "./organizer";

let tickets: readonly Ticket[] = gateTickets;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useTickets = () =>
  useSyncExternalStore(
    subscribe,
    () => tickets,
    () => gateTickets,
  );

export function scanTicket(input: string, by: string): ScanResult {
  const { result, list } = scan(tickets, input, gateEventCode, new Date().toISOString(), by);
  if (list !== tickets) {
    tickets = list;
    listeners.forEach((listener) => listener());
  }
  return result;
}

export function undoTicket(code: string) {
  tickets = undoCheckIn(tickets, code);
  listeners.forEach((listener) => listener());
}

export const resetTickets = () => {
  tickets = gateTickets;
  listeners.forEach((listener) => listener());
};

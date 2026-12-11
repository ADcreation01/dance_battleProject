"use client";

// The gate's ticket list and checks (TIX-2). With Supabase set up, scans go to `check_in`, which
// answers with who the ticket is for and whether it was used; the list comes from `gate_list`.
// Without it, the preview list in this browser. Offline checking arrives with the offline step.
import { useCallback, useEffect, useRef, useState } from "react";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { ticketCode } from "@/lib/mock/registrations";
import { scanTicket, undoTicket, useTickets } from "@/lib/mock/gate-store";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import { type ScanResult, type Ticket, findTicket } from "@/lib/tickets/check-in";
import { checkIn, checkInByHash, toScanResult, undoCheckInByHash } from "@/lib/tickets/gate-core";
import { tokenFromScan } from "@/lib/tickets/token";

export type GateView = {
  /** False until the first try at loading the ticket list has finished. */
  ready: boolean;
  tickets: readonly Ticket[];
  scan: (input: string, by: string) => Promise<ScanResult>;
  /** Returns an error message, or null when it worked. */
  undo: (code: string) => Promise<string | null>;
};

function usePreviewGate(): GateView {
  const tickets = useTickets();
  return {
    ready: true,
    tickets,
    scan: async (input, by) => scanTicket(input, by),
    undo: async (code) => (undoTicket(code), null),
  };
}

const POLL_MS = 20_000;
const NO_CONNECTION_MESSAGE = "No connection. Scan again when the phone is back online.";
const NO_CONNECTION: ScanResult = { kind: "error", message: NO_CONNECTION_MESSAGE };
const NO_LIST: ScanResult = {
  kind: "error",
  message: "The ticket list has not loaded. Check the connection and try again.",
};

function useLiveGate(eventId: string): GateView {
  const catalogue = useCatalogue();
  const event = catalogue.findEvent(eventId);
  const eventCategory = catalogue.findCategory;
  const [state, setState] = useState<{ ready: boolean; tickets: Ticket[] }>({
    ready: false,
    tickets: [],
  });
  // The list holds the hash of each ticket's token, so a name or code picked from it can be checked.
  const hashes = useRef(new Map<string, string>());
  const loaded = useRef(false);

  const refresh = useCallback(async () => {
    const { data, error } = await (await getSupabase()).rpc("gate_list", { p_event: eventId });
    if (error) return setState((s) => ({ ...s, ready: true }));
    hashes.current = new Map();
    loaded.current = true;
    const tickets = data.map((row): Ticket => {
      const code = ticketCode(
        {
          id: row.token_hash,
          entryNo: row.entry_no,
          categoryId: row.category_id,
          displayName: row.name,
          status: "approved",
          createdAt: "",
        },
        { findCategory: () => eventCategory(row.category_id), findEvent: () => event },
      );
      hashes.current.set(code, row.token_hash);
      return {
        code,
        entryId: row.token_hash,
        name: row.name,
        categoryId: row.category_id,
        categoryName: row.category,
        approved: true,
        ...(row.checked_in_at ? { checkedInAt: row.checked_in_at } : {}),
      };
    });
    setState({ ready: true, tickets });
  }, [eventId, event, eventCategory]);

  useEffect(() => {
    // First load on the next tick, then every 20 seconds. Other phones' check-ins show up here.
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);

  const scan = useCallback(
    async (input: string): Promise<ScanResult> => {
      try {
        const db = await getSupabase();
        let outcome;
        if (tokenFromScan(input)) {
          outcome = await checkIn(db, { eventId, scan: input });
        } else {
          // A typed code or name: find it on the list, then check that ticket in by its hash.
          const found = findTicket(state.tickets, input);
          const hash = found && hashes.current.get(found.code);
          // With no list, a good ticket must not read as a bad one.
          if (!hash) return loaded.current ? { kind: "invalid" } : NO_LIST;
          outcome = await checkInByHash(db, eventId, hash);
        }
        if (!outcome.ok) return { kind: "error", message: outcome.message };
        void refresh();
        return toScanResult(outcome.data);
      } catch {
        return NO_CONNECTION;
      }
    },
    [eventId, refresh, state.tickets],
  );

  const undo = useCallback(
    async (code: string) => {
      const hash = hashes.current.get(code);
      if (!hash) return "We could not find that ticket. Refresh and try again.";
      try {
        const result = await undoCheckInByHash(await getSupabase(), eventId, hash);
        await refresh();
        return result.ok ? null : result.message;
      } catch {
        return NO_CONNECTION_MESSAGE;
      }
    },
    [eventId, refresh],
  );

  return { ready: state.ready, tickets: state.tickets, scan, undo };
}

export const useGate: (eventId: string) => GateView = hasSupabase ? useLiveGate : usePreviewGate;

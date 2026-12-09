"use client";

// TIX-1: the text inside a ticket's QR. In the live app the server makes it from the ticket id and
// its secret each time, and the phone keeps the last one so the ticket still opens offline at the
// gate. In preview mode it is a placeholder.
import { useEffect, useState } from "react";
import { ticketLinkAction } from "@/app/(app)/dancer/actions";
import { hasSupabase } from "@/lib/supabase/env";

const key = (entryId: string) => `bk-ticket-link:${entryId}`;

function remembered(entryId: string) {
  try {
    return window.localStorage.getItem(key(entryId));
  } catch {
    return null;
  }
}

export type TicketLink =
  { status: "loading" } | { status: "ready"; link: string } | { status: "error"; message: string };

export function useTicketLink(entryId: string, placeholder: string): TicketLink {
  const [state, setState] = useState<TicketLink>(
    hasSupabase ? { status: "loading" } : { status: "ready", link: placeholder },
  );

  useEffect(() => {
    if (!hasSupabase) return;
    let stale = false;
    // Offline or failing: fall back to the link this phone kept the last time it worked.
    const fallback = (message: string) => {
      const saved = remembered(entryId);
      setState(saved ? { status: "ready", link: saved } : { status: "error", message });
    };
    void ticketLinkAction({ entryId })
      .then((result) => {
        if (stale) return;
        if (!result.ok) return fallback(result.message);
        setState({ status: "ready", link: result.data.link });
        try {
          window.localStorage.setItem(key(entryId), result.data.link);
        } catch {
          // Storage is full or blocked; the ticket still shows this time.
        }
      })
      .catch(() => {
        if (!stale) {
          fallback("No connection. Open this ticket once while online so it works at the gate.");
        }
      });
    return () => {
      stale = true;
    };
  }, [entryId]);

  return state;
}

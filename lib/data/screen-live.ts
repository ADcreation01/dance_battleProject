"use client";

// The projector on the database (LIVE-2, LIVE-3). No login: it reads public rows with the anon
// key. Realtime pushes changes to live_state, battles and closed rounds; a 5 second refresh covers
// a dropped socket. Votes are never pushed: they become readable only after the round closes.
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { fetchScreen } from "./screen-fetch";
import type { ScreenData } from "./screen-rows";

export type ScreenLive =
  { status: "loading" } | { status: "error" } | { status: "ready"; data: ScreenData };

export function useScreenLive(eventId: string): ScreenLive {
  const [state, setState] = useState<ScreenLive>({ status: "loading" });

  useEffect(() => {
    let stopped = false;
    let teardown = () => {};
    const load = async () => {
      try {
        const data = await fetchScreen(await getSupabase(), eventId);
        if (!stopped) setState({ status: "ready", data });
      } catch {
        // Keep showing the last picture if the network drops.
        if (!stopped) setState((s) => (s.status === "ready" ? s : { status: "error" }));
      }
    };
    void load();
    void getSupabase().then((db) => {
      if (stopped) return;
      const channel = db
        .channel(`screen:${eventId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "live_state", filter: `event_id=eq.${eventId}` },
          () => void load(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "battles" },
          () => void load(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "battle_rounds" },
          () => void load(),
        )
        .subscribe();
      teardown = () => void db.removeChannel(channel);
    });
    const timer = setInterval(() => void load(), 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
      teardown();
    };
  }, [eventId]);

  return state;
}

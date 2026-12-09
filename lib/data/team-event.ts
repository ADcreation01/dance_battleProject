"use client";

// The event a team screen is about. Unlike the public catalogue this includes drafts, because
// row-level security lets an event's own team read them.
import { useEffect, useState } from "react";
import { findEvent } from "@/lib/mock/data";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";

export type TeamEvent = { id: string; slug: string; name: string };

export type TeamEventState =
  { status: "loading" } | { status: "missing" } | { status: "ready"; event: TeamEvent };

export function useTeamEvent(eventId: string): TeamEventState {
  const [loaded, setLoaded] = useState<{ id: string; event: TeamEvent | null } | null>(null);

  useEffect(() => {
    if (!hasSupabase) return;
    let stale = false;
    void getSupabase()
      .then((db) => db.from("events").select("id, slug, title").eq("id", eventId).maybeSingle())
      .then(({ data }) => {
        if (stale) return;
        setLoaded({
          id: eventId,
          event: data ? { id: data.id, slug: data.slug, name: data.title } : null,
        });
      });
    return () => {
      stale = true;
    };
  }, [eventId]);

  if (!hasSupabase) {
    const sample = findEvent(eventId);
    return sample
      ? { status: "ready", event: { id: sample.id, slug: sample.slug, name: sample.name } }
      : { status: "missing" };
  }
  if (loaded?.id !== eventId) return { status: "loading" };
  return loaded.event ? { status: "ready", event: loaded.event } : { status: "missing" };
}

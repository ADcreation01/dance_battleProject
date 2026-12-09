"use client";

// The logged-in dancer's own profile page (PRO-1): their public profile numbers and results, the
// crew they captain and the crew invites waiting for an answer.
import { useCallback, useEffect, useState } from "react";
import type { ResultLine } from "@/lib/mock/people";
import { getSupabase } from "@/lib/supabase/client";
import { fetchCrewInvites, type CrewInvite } from "./my-crew";
import { fetchProfile } from "./people-fetch";

export type MyProfileData = {
  name: string;
  handle: string | null;
  city: string;
  artist: boolean;
  stats: { value: string; label: string }[];
  results: ResultLine[];
  crew: { id: string; name: string } | null;
  invites: CrewInvite[];
};

export function useMyProfile(userId: string | null) {
  const [loaded, setLoaded] = useState<{ userId: string; data: MyProfileData | null } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    void (async () => {
      try {
        const db = await getSupabase();
        const [own, captain, invites] = await Promise.all([
          db.from("profiles").select("name, handle, city").eq("id", userId).maybeSingle(),
          db.from("crews").select("id, name").eq("captain_id", userId).limit(1),
          fetchCrewInvites(db, userId),
        ]);
        if (own.error) throw own.error;
        if (captain.error) throw captain.error;
        const page = own.data?.handle ? await fetchProfile(db, own.data.handle) : null;
        const data: MyProfileData = {
          name: own.data?.name ?? "",
          handle: own.data?.handle ?? null,
          city: own.data?.city ?? "",
          artist: page?.artist != null,
          stats: page?.stats ?? [],
          results: page?.results ?? [],
          crew: captain.data?.[0] ?? null,
          invites,
        };
        if (!stale) setLoaded({ userId, data });
      } catch {
        if (!stale) setLoaded({ userId, data: null });
      }
    })();
    return () => {
      stale = true;
    };
  }, [userId, tick]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const data = userId && loaded?.userId === userId ? loaded.data : null;
  return { data, ready: !userId || loaded?.userId === userId, refresh };
}

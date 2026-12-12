"use client";

// REG-1: does the signed-in person have a turned-on, filled artist profile? The register screen
// asks before it shows the form; the database asks again in register_entry, so this is only for
// showing the reason early. Without Supabase (preview) there is no database to enforce it, so the
// screen lets the sample accounts through.
import { useEffect, useState } from "react";
import { useSession } from "@/lib/auth/session";
import { missingForRegistering } from "@/lib/artist/profile-ready";
import { getSupabase, type Db } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";

export type ArtistReady =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "missing"; missing: string[] }
  /** The check could not run; the database still decides when the person submits. */
  | { status: "unknown" };

async function readMissing(db: Db, userId: string): Promise<string[]> {
  const [profile, role] = await Promise.all([
    db.from("profiles").select("name, handle, city, bio, styles").eq("id", userId).maybeSingle(),
    db.from("user_roles").select("role").eq("user_id", userId).eq("role", "artist").maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (role.error) throw role.error;
  return missingForRegistering({
    on: role.data !== null,
    name: profile.data?.name ?? null,
    handle: profile.data?.handle ?? null,
    city: profile.data?.city ?? null,
    bio: profile.data?.bio ?? null,
    styles: profile.data?.styles ?? null,
  });
}

function useLiveArtistReady(): ArtistReady {
  const { session } = useSession();
  const userId = session?.userId;
  const [state, setState] = useState<ArtistReady>({ status: "loading" });
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void (async () => {
      try {
        const missing = await readMissing(await getSupabase(), userId);
        if (live) setState(missing.length ? { status: "missing", missing } : { status: "ready" });
      } catch {
        if (live) setState({ status: "unknown" });
      }
    })();
    return () => {
      live = false;
    };
  }, [userId]);
  return state;
}

const usePreviewArtistReady = (): ArtistReady => ({ status: "ready" });

export const useArtistReady: () => ArtistReady = hasSupabase
  ? useLiveArtistReady
  : usePreviewArtistReady;

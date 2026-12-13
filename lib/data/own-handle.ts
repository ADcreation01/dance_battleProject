"use client";

// The handle of the signed-in person's own profile, so a public profile page can show "Edit
// profile" only to its owner. The public page itself is the same for everyone and cached; this is
// asked in the browser after it loads. Null while loading, when signed out, or with no handle yet.
import { useEffect, useState } from "react";
import { useSession } from "@/lib/auth/session";
import { handleForUser } from "@/lib/mock/people";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";

function useLiveOwnHandle(): string | null {
  const { session } = useSession();
  const userId = session?.userId;
  const [found, setFound] = useState<{ userId: string; handle: string | null } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void (async () => {
      try {
        const { data } = await (
          await getSupabase()
        )
          .from("profiles")
          .select("handle")
          .eq("id", userId)
          .maybeSingle();
        if (live) setFound({ userId, handle: data?.handle ?? null });
      } catch {
        if (live) setFound({ userId, handle: null });
      }
    })();
    return () => {
      live = false;
    };
  }, [userId]);
  return found && found.userId === userId ? found.handle : null;
}

function usePreviewOwnHandle(): string | null {
  const { session } = useSession();
  return session ? handleForUser(session.userId) : null;
}

export const useOwnHandle: () => string | null = hasSupabase
  ? useLiveOwnHandle
  : usePreviewOwnHandle;

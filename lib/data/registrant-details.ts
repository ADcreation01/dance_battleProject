"use client";

// REG-1: what the register form starts with. Only what the person already saved in their own
// profile (name, city) and artist page (private phone number); anything missing stays blank so they
// type it themselves. Nothing here is made up. Without Supabase (preview) only the sample account's
// name is known.
import { useEffect, useState } from "react";
import { useSession } from "@/lib/auth/session";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";

export type RegistrantDetails = {
  /** False until the saved details have been read, so the form does not start with stale blanks. */
  ready: boolean;
  fullName: string;
  city: string;
  phone: string;
};

const blank = { fullName: "", city: "", phone: "" };

function useLiveDetails(): RegistrantDetails {
  const { session } = useSession();
  const userId = session?.userId;
  const [loaded, setLoaded] = useState<{ userId: string; details: typeof blank } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void (async () => {
      try {
        const db = await getSupabase();
        const [profile, contact, buyer] = await Promise.all([
          db.from("profiles").select("name, city").eq("id", userId).maybeSingle(),
          db.from("artist_contacts").select("phone").eq("user_id", userId).maybeSingle(),
          // An audience buyer's phone from an earlier ticket (REG-2).
          db.from("audience_contacts").select("phone").eq("user_id", userId).maybeSingle(),
        ]);
        if (!live) return;
        setLoaded({
          userId,
          details: {
            fullName: profile.data?.name ?? "",
            city: profile.data?.city ?? "",
            phone: contact.data?.phone ?? buyer.data?.phone ?? "",
          },
        });
      } catch {
        if (live) setLoaded({ userId, details: blank });
      }
    })();
    return () => {
      live = false;
    };
  }, [userId]);

  if (!userId) return { ready: true, ...blank };
  return loaded?.userId === userId
    ? { ready: true, ...loaded.details }
    : { ready: false, ...blank };
}

function usePreviewDetails(): RegistrantDetails {
  const { session } = useSession();
  return { ready: true, ...blank, fullName: session?.name ?? "" };
}

export const useRegistrantDetails: () => RegistrantDetails = hasSupabase
  ? useLiveDetails
  : usePreviewDetails;

"use client";

// The crew a captain registers for events (REG-2): its name and the active members to pick a roster
// from. In the database the roster is picked by member id; in the preview, by sample name.
import { useSession } from "@/lib/auth/session";
import { findCrew } from "@/lib/mock/people";
import { hasSupabase } from "@/lib/supabase/env";
import { useMyCrew } from "./my-crew";

export type RosterCrew = {
  id: string;
  name: string;
  members: { key: string; name: string; role: "Captain" | "Member" }[];
};

function usePreviewRosterCrew(): RosterCrew | null {
  const { session } = useSession();
  const crew = session?.captainCrewIds.map(findCrew).find(Boolean);
  return crew
    ? {
        id: crew.id,
        name: crew.name,
        members: crew.members.map((m) => ({ key: m.name, name: m.name, role: m.role })),
      }
    : null;
}

function useLiveRosterCrew(): RosterCrew | null {
  const { session } = useSession();
  const { state } = useMyCrew(session?.captainCrewIds[0] ?? null);
  if (state.status !== "ready") return null;
  return {
    id: state.crew.id,
    name: state.crew.name,
    // Only members who have joined can be on a roster.
    members: state.crew.members
      .filter((m) => !m.invited)
      .map((m) => ({ key: m.userId, name: m.name, role: m.role })),
  };
}

export const useRosterCrew = hasSupabase ? useLiveRosterCrew : usePreviewRosterCrew;

// Turns what the database says about a logged-in person into the `Session` the screens use.
// The database stays the boundary: this only decides what the interface shows.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { AccountRole, EventRole, Session } from "./access";

const accountRoles: readonly string[] = ["artist", "organizer", "super_admin"];
const eventRoles: readonly string[] = [
  "judge",
  "head_judge",
  "approver",
  "gate",
  "host",
  "co_organizer",
];

export type SessionRows = {
  userId: string;
  email?: string | null;
  profileName?: string | null;
  roles: readonly { role: string }[];
  staff: readonly { event_id: string; role: string }[];
  ownedEventIds: readonly string[];
  captainCrewIds: readonly string[];
};

/** "arnab.dutta@example.com" becomes "Arnab Dutta" when the person has not set a name. */
function nameFrom(profileName: string | null | undefined, email: string | null | undefined) {
  if (profileName?.trim()) return profileName.trim();
  const local = email?.split("@")[0] ?? "";
  const words = local.split(/[._-]+/).filter(Boolean);
  return words.length ? words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ") : "Dancer";
}

export function toSession(rows: SessionRows): Session {
  return {
    userId: rows.userId,
    name: nameFrom(rows.profileName, rows.email),
    accountRoles: rows.roles
      .map((r) => r.role)
      .filter((role): role is AccountRole => accountRoles.includes(role)),
    ownedEventIds: [...rows.ownedEventIds],
    staff: rows.staff
      .filter((s) => eventRoles.includes(s.role))
      .map((s) => ({ eventId: s.event_id, role: s.role as EventRole })),
    captainCrewIds: [...rows.captainCrewIds],
  };
}

/** Reads the person's own rows. Row-level security lets everyone read exactly these. */
export async function loadSession(
  supabase: SupabaseClient<Database>,
  user: { id: string; email?: string | null },
): Promise<Session> {
  const [profile, roles, staff, organizers, crews] = await Promise.all([
    supabase.from("profiles").select("name").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase
      .from("event_staff")
      .select("event_id, role")
      .eq("user_id", user.id)
      .eq("status", "active"),
    supabase.from("organizers").select("id").eq("owner_id", user.id).eq("status", "approved"),
    supabase.from("crews").select("id").eq("captain_id", user.id),
  ]);
  for (const result of [profile, roles, staff, organizers, crews]) {
    if (result.error) throw result.error;
  }

  const organizerIds = (organizers.data ?? []).map((o) => o.id);
  const events = organizerIds.length
    ? await supabase.from("events").select("id").in("organizer_id", organizerIds)
    : { data: [], error: null };
  if (events.error) throw events.error;

  return toSession({
    userId: user.id,
    email: user.email,
    profileName: profile.data?.name,
    roles: roles.data ?? [],
    staff: staff.data ?? [],
    ownedEventIds: (events.data ?? []).map((e) => e.id),
    captainCrewIds: (crews.data ?? []).map((c) => c.id),
  });
}

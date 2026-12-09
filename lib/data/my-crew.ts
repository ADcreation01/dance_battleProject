"use client";

// A crew as its captain manages it (PRO-2), and a dancer's crew invites. Row-level security lets the
// captain read pending invites and lets anyone read active members; names come from public profiles.
import { useCallback, useEffect, useState } from "react";
import { fromDbError } from "@/lib/actions/result";
import { refreshSession } from "@/lib/auth/session";
import { getSupabase, type Db } from "@/lib/supabase/client";

export type Outcome<T = null> = { ok: true; data: T } | { ok: false; message: string };

export type CrewMemberRow = {
  userId: string;
  name: string;
  role: "Captain" | "Member";
  invited: boolean;
};
export type MyCrew = {
  id: string;
  slug: string;
  name: string;
  city: string;
  members: CrewMemberRow[];
};

export async function fetchMyCrew(db: Db, crewId: string): Promise<MyCrew | null> {
  const crew = await db
    .from("crews")
    .select("id, slug, name, city, captain_id")
    .eq("id", crewId)
    .maybeSingle();
  if (crew.error) throw crew.error;
  if (!crew.data) return null;
  const members = await db.from("crew_members").select("user_id, status").eq("crew_id", crewId);
  if (members.error) throw members.error;
  const ids = (members.data ?? []).map((m) => m.user_id);
  const people = ids.length
    ? await db.from("profiles").select("id, name").in("id", ids)
    : { data: [], error: null };
  if (people.error) throw people.error;
  const names = new Map((people.data ?? []).map((p) => [p.id, p.name]));
  const list: CrewMemberRow[] = (members.data ?? []).map((m) => ({
    userId: m.user_id,
    name: names.get(m.user_id) ?? "Dancer",
    role: m.user_id === crew.data!.captain_id ? "Captain" : "Member",
    invited: m.status === "invited",
  }));
  list.sort(
    (a, b) =>
      Number(b.role === "Captain") - Number(a.role === "Captain") ||
      Number(a.invited) - Number(b.invited) ||
      a.name.localeCompare(b.name),
  );
  return {
    id: crew.data.id,
    slug: crew.data.slug,
    name: crew.data.name,
    city: crew.data.city ?? "",
    members: list,
  };
}

export type MyCrewState =
  { status: "loading" } | { status: "missing" } | { status: "ready"; crew: MyCrew };

export function useMyCrew(crewId: string | null) {
  const [loaded, setLoaded] = useState<{ id: string; crew: MyCrew | null } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!crewId) return;
    let stale = false;
    void getSupabase()
      .then((db) => fetchMyCrew(db, crewId))
      .then((crew) => {
        if (!stale) setLoaded({ id: crewId, crew });
      })
      .catch(() => {
        if (!stale) setLoaded({ id: crewId, crew: null });
      });
    return () => {
      stale = true;
    };
  }, [crewId, tick]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const state: MyCrewState =
    !crewId || loaded?.id !== crewId
      ? { status: "loading" }
      : loaded.crew
        ? { status: "ready", crew: loaded.crew }
        : { status: "missing" };
  return { state, refresh };
}

/** Always answers "sent", so it cannot be used to find out whose email has an account. */
export async function inviteMember(crewId: string, email: string): Promise<Outcome> {
  const { error } = await (
    await getSupabase()
  ).rpc("invite_crew_member", {
    p_crew: crewId,
    p_email: email,
  });
  return error ? fromDbError(error) : { ok: true, data: null };
}

export async function removeMember(crewId: string, userId: string): Promise<Outcome> {
  const { error } = await (
    await getSupabase()
  )
    .from("crew_members")
    .delete()
    .eq("crew_id", crewId)
    .eq("user_id", userId);
  return error ? fromDbError(error) : { ok: true, data: null };
}

export async function transferCaptaincy(crewId: string, userId: string): Promise<Outcome> {
  const { error } = await (
    await getSupabase()
  ).rpc("transfer_captaincy", {
    p_crew: crewId,
    p_to: userId,
  });
  if (error) return fromDbError(error);
  // The login's roles include the crews this person captains.
  await refreshSession();
  return { ok: true, data: null };
}

/** "Rhythm Republic" becomes "rhythm-republic". Always 2 to 60 characters of a to z, 0 to 9 and dashes. */
export function slugify(name: string, suffix = ""): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return (base.length >= 2 ? base : "crew") + suffix;
}

/** PRO-2: creates the crew with the caller as captain. The database makes the captain an active member. */
export async function createCrew(input: {
  userId: string;
  name: string;
  city: string;
  styles: string[];
}): Promise<Outcome<{ id: string }>> {
  const db = await getSupabase();
  for (let attempt = 0; attempt < 3; attempt++) {
    const suffix = attempt === 0 ? "" : `-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await db
      .from("crews")
      .insert({
        name: input.name,
        slug: slugify(input.name, suffix),
        city: input.city,
        styles: input.styles,
        captain_id: input.userId,
      })
      .select("id")
      .single();
    if (!error) {
      await refreshSession();
      return { ok: true, data: { id: data.id } };
    }
    if (error.code !== "23505") return fromDbError(error);
  }
  return { ok: false, message: "That crew name is taken. Try a slightly different name." };
}

export type CrewInvite = { crewId: string; name: string };

export async function fetchCrewInvites(db: Db, userId: string): Promise<CrewInvite[]> {
  const { data, error } = await db
    .from("crew_members")
    .select("crew_id, crews(name)")
    .eq("user_id", userId)
    .eq("status", "invited");
  if (error) throw error;
  return (data ?? []).flatMap((row) => {
    const crew = Array.isArray(row.crews) ? row.crews[0] : row.crews;
    return crew ? [{ crewId: row.crew_id, name: crew.name }] : [];
  });
}

export async function acceptInvite(crewId: string): Promise<Outcome> {
  const { error } = await (await getSupabase()).rpc("accept_crew_invite", { p_crew: crewId });
  return error ? fromDbError(error) : { ok: true, data: null };
}

export async function declineInvite(crewId: string, userId: string): Promise<Outcome> {
  return removeMember(crewId, userId);
}

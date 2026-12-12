"use client";

// The super admin's console on the database (ADM-1 to ADM-5). Every change goes through an SQL
// function that checks the caller is the super admin; leads are updated directly, which row-level
// security allows only for the super admin.
import { fail, fromDbError, ok, type ActionResult } from "@/lib/actions/result";
import type { LeadStatus, OrganizerStatus } from "@/lib/mock/admin-data";
import type { Db } from "@/lib/supabase/client";
import {
  toArtists,
  toCounts,
  toLeads,
  toModeration,
  toOrganizers,
  type Counts,
  type Lead,
} from "./admin-rows";
import type { ArtistRequest, ModerationItem, OrganizerApplication } from "@/lib/mock/admin-data";

export type AdminData = {
  counts: Counts;
  organizers: OrganizerApplication[];
  moderation: ModerationItem[];
  artists: ArtistRequest[];
  leads: Lead[];
};

const LIST_LIMIT = 200;

export async function fetchAdmin(db: Db): Promise<AdminData> {
  const [counts, organizers, events, profiles, roles, leads] = await Promise.all([
    db.rpc("platform_counts"),
    db
      .from("organizers")
      .select("id, name, city, social, phone, upi_id, created_at, status, decision_reason")
      .order("created_at", { ascending: false })
      .limit(LIST_LIMIT),
    db
      .from("events")
      .select("id, title, hidden, hidden_reason, organizer_id")
      .neq("status", "draft")
      .order("created_at", { ascending: false })
      .limit(LIST_LIMIT),
    db
      .from("profiles")
      .select("id, name, handle, city, styles, hidden, hidden_reason")
      .order("created_at", { ascending: false })
      .limit(LIST_LIMIT),
    db.from("user_roles").select("user_id, verified").eq("role", "artist"),
    db
      .from("leads")
      .select(
        "id, name, phone, organization, city, event_type, expected_date, message, status, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(LIST_LIMIT),
  ]);
  for (const r of [counts, organizers, events, profiles, roles, leads]) {
    if (r.error) throw r.error;
  }
  const c = counts.data as {
    users: number;
    events: number;
    registrations: number;
    check_ins: number;
  };
  const organizerNames = Object.fromEntries((organizers.data ?? []).map((o) => [o.id, o.name]));
  return {
    counts: toCounts(c),
    organizers: toOrganizers(organizers.data ?? []),
    moderation: toModeration(events.data ?? [], profiles.data ?? [], organizerNames),
    artists: toArtists(roles.data ?? [], profiles.data ?? []),
    leads: toLeads(leads.data ?? []),
  };
}

const plain = (error: { code?: string; message: string }) => fromDbError(error);

export async function decideOrganizer(
  db: Db,
  id: string,
  status: Exclude<OrganizerStatus, "pending">,
  reason?: string,
): Promise<ActionResult> {
  const { error } = await db.rpc("admin_decide_organizer", {
    p_organizer: id,
    p_status: status,
    p_reason: reason,
  });
  return error ? plain(error) : ok(null);
}

export async function setHidden(
  db: Db,
  item: ModerationItem,
  hidden: boolean,
  reason?: string,
): Promise<ActionResult> {
  if (item.kind === "Image")
    return fail("Images cannot be hidden on their own. Hide the event or profile.");
  const { error } = await db.rpc("admin_set_hidden", {
    p_kind: item.kind === "Event" ? "event" : "profile",
    p_id: item.id,
    p_hidden: hidden,
    p_reason: reason,
  });
  return error ? plain(error) : ok(null);
}

export async function setVerified(
  db: Db,
  userId: string,
  verified: boolean,
): Promise<ActionResult> {
  const { error } = await db.rpc("admin_set_artist_verified", {
    p_user: userId,
    p_verified: verified,
  });
  return error ? plain(error) : ok(null);
}

export async function setLeadStatus(db: Db, id: string, status: LeadStatus): Promise<ActionResult> {
  const { data, error } = await db.from("leads").update({ status }).eq("id", id).select("id");
  if (error) return plain(error);
  return data.length
    ? ok(null)
    : fail("You do not have access to do this. Log in as the super admin.");
}

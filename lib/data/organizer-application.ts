// ORG-1: a dancer's own organizer application. Row-level security lets a person add one row for
// themselves and read it back; the database sets the status to "pending", and only the super admin
// can change it (admin_decide_organizer).
import { fail, fromDbError, NO_CONNECTION, ok, type ActionResult } from "@/lib/actions/result";
import type { Db } from "@/lib/supabase/client";
import type { OrganizerApplication } from "@/lib/validation/registration";

export type MyApplication = {
  name: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  /** Why it was rejected or suspended, as the super admin wrote it. */
  reason: string | null;
};

/** The person's application, or null if they have not applied. Throws if it cannot be read. */
export async function fetchMyApplication(db: Db, userId: string): Promise<MyApplication | null> {
  // The filter matters: the super admin can read everyone's rows.
  const { data, error } = await db
    .from("organizers")
    .select("name, status, decision_reason")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data
    ? {
        name: data.name,
        status: data.status as MyApplication["status"],
        reason: data.decision_reason,
      }
    : null;
}

/** "already" means this account has an application, for example one sent from another phone. */
export async function applyAsOrganizer(
  db: Db,
  userId: string,
  application: OrganizerApplication,
): Promise<ActionResult<"sent" | "already">> {
  const { error } = await db.from("organizers").insert({
    owner_id: userId,
    name: application.name,
    city: application.city,
    phone: application.phone,
    social: application.social,
    upi_id: application.upiId,
  });
  if (!error) return ok("sent");
  // One application per account (organizers.owner_id is unique).
  if (error.code === "23505") return ok("already");
  return error.code ? fromDbError(error) : fail(NO_CONNECTION);
}

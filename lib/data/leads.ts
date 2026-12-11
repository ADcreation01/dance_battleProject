// PUB-4: the "Talk to us" form. Visitors cannot write the leads table; they call submit_lead, which
// drops a filled honeypot without a word and allows three requests an hour from one phone number.
import { fail, fromDbError, NO_CONNECTION, ok, type ActionResult } from "@/lib/actions/result";
import type { Db } from "@/lib/supabase/client";
import type { Lead } from "@/lib/validation/lead";

export async function sendLead(db: Db, lead: Lead): Promise<ActionResult> {
  const { error } = await db.rpc("submit_lead", {
    p_name: lead.name,
    p_phone: lead.phone,
    p_city: lead.city,
    p_organization: lead.organization,
    p_event_type: lead.eventType,
    // The date is optional and the database takes null; the generated types cannot say so.
    p_expected_date: (lead.expectedDate || null) as string,
    p_message: lead.message,
    p_website: lead.website,
  });
  if (!error) return ok(null);
  // 54000 is the hourly limit; its message is written for the person.
  if (error.code === "54000") return fail(error.message);
  return error.code ? fromDbError(error) : fail(NO_CONNECTION);
}

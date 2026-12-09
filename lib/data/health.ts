// The health check behind /api/health. A daily ping from GitHub runs it so the free Supabase
// project never pauses for being idle. It reads one row with the public key, so it proves the
// database answers without needing anyone to be signed in.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Health = { ok: true } | { ok: false; reason: string };

/** Asks the database for at most one event id. Zero rows is fine: the database still answered. */
export async function checkHealth(db: Pick<SupabaseClient, "from">): Promise<Health> {
  try {
    const { error } = await db.from("events").select("id").limit(1);
    return error ? { ok: false, reason: "The database returned an error." } : { ok: true };
  } catch {
    return { ok: false, reason: "The database could not be reached." };
  }
}

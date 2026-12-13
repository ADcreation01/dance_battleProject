// Test data goes straight into the local database with the service role key. That key lives only in
// test code and never reaches the app (project security rule).
import { createClient } from "@supabase/supabase-js";
import { e2eEnv } from "./env";

export const ids = {
  event: "5eed0000-0000-4000-8000-0000000000e1",
  solo: "5eed0000-0000-4000-8000-0000000000c3",
  oneVone: "5eed0000-0000-4000-8000-0000000000c1",
  organizerUser: "5eed0000-0000-4000-8000-000000000001",
  dancerUser: "5eed0000-0000-4000-8000-000000000002",
} as const;

export function admin() {
  const env = e2eEnv();
  return createClient(env.supabaseUrl, env.serviceKey, { auth: { persistSession: false } });
}

const some = "00000000-0000-0000-0000-000000000000";

/** The extra judges some tests add. Fixed ids, so a test can clear them and a rerun finds them. */
export const extraJudgeId = (n: number) => `e2e10000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Takes the extra judges off the event, so a bracket test starts with one judge again. */
export async function removeExtraJudges() {
  const { error } = await admin()
    .from("event_staff")
    .delete()
    .eq("event_id", ids.event)
    .like("invited_email", "e2e-judge-%");
  if (error) throw new Error(`Could not clear extra judges: ${error.message}`);
}

/** Clears what earlier tests did to the seeded event: entries, battles, scores and live state. */
export async function resetActivity() {
  const db = admin();
  const wipe = async (table: string, column = "id") => {
    const { error } = await db.from(table).delete().neq(column, some);
    if (error) throw new Error(`Could not clear ${table}: ${error.message}`);
  };
  await removeExtraJudges();
  await wipe("live_state", "event_id");
  await wipe("stages"); // takes battles, rounds and votes with it
  await wipe("entries"); // takes payments, tickets, scores and decisions with it
  const { error } = await db
    .from("categories")
    .update({ results_mode: "none" })
    .eq("event_id", ids.event);
  if (error) throw new Error(error.message);
}

/** Returns the data, or throws with the database's message so a test never runs on half data. */
export async function must<T>(
  result: PromiseLike<{ data: T; error: { message: string } | null }>,
): Promise<NonNullable<T>> {
  const { data, error } = await result;
  if (error) throw new Error(error.message);
  if (data === null || data === undefined) throw new Error("The database returned nothing.");
  return data as NonNullable<T>;
}

/**
 * REG-1: the seeded dancer registers only with a turned-on, filled artist profile. `true` fills it
 * in (the name stays, other tests read it on the ticket); `"incomplete"` turns it on but leaves it
 * empty; `false` puts the account back to a brand new one with no artist profile.
 */
export async function setDancerArtistReady(ready: boolean | "incomplete") {
  const db = admin();
  if (ready === "incomplete") {
    // The artist profile is turned on but still empty: the register screen says what is missing.
    const { error: roleError } = await db
      .from("user_roles")
      .upsert({ user_id: ids.dancerUser, role: "artist" }, { onConflict: "user_id,role" });
    if (roleError) throw new Error(roleError.message);
    await must(
      db
        .from("profiles")
        .update({ handle: null, city: null, bio: null, styles: [] })
        .eq("id", ids.dancerUser)
        .select("id"),
    );
  } else if (ready) {
    const { error: roleError } = await db
      .from("user_roles")
      .upsert({ user_id: ids.dancerUser, role: "artist" }, { onConflict: "user_id,role" });
    if (roleError) throw new Error(roleError.message);
    await must(
      db
        .from("profiles")
        .update({ handle: "e2e-dancer", city: "Pune", bio: "I dance.", styles: ["breaking"] })
        .eq("id", ids.dancerUser)
        .select("id"),
    );
  } else {
    await db.from("user_roles").delete().eq("user_id", ids.dancerUser).eq("role", "artist");
    await must(
      db
        .from("profiles")
        .update({ handle: null, city: null, bio: null, styles: [] })
        .eq("id", ids.dancerUser)
        .select("id"),
    );
  }
}

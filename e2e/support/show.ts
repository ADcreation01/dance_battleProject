// Builds the state of a show for the tests: dancers with approved entries, a bracket, a live battle.
// Setup that is not the thing under test goes through the same SQL functions the app uses, called
// with the organizer's own login, so the rules are the real ones.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { accounts, type Role } from "./auth";
import { admin, extraJudgeId, ids, must } from "./db";
import { e2eEnv } from "./env";
import { knownMessages, waitForCode } from "./mail";

export type Dancer = { id: string; name: string; entryId: string };

/** n dancers with an approved entry in the category. Names are "E2E Dancer 1", "E2E Dancer 2"... */
export async function enterDancers(n: number, categoryId: string = ids.oneVone): Promise<Dancer[]> {
  const db = admin();
  const dancers: Dancer[] = [];
  for (let i = 1; i <= n; i++) {
    const id = `e2e00000-0000-4000-8000-${String(i).padStart(12, "0")}`;
    const name = `E2E Dancer ${i}`;
    // The account stays between runs; a second run finds it there.
    await db.auth.admin.createUser({
      id,
      email: `e2e-dancer-${i}@battlekrew.test`,
      email_confirm: true,
      user_metadata: { name },
    });
    await must(db.from("profiles").update({ name }).eq("id", id).select("id"));
    const entry = await must(
      db
        .from("entries")
        .insert({ category_id: categoryId, user_id: id, status: "approved" })
        .select("id")
        .single(),
    );
    dancers.push({ id, name, entryId: entry.id });
  }
  return dancers;
}

/** A client signed in as a seeded account, for calling SQL functions as that person would. */
export async function signedIn(who: Role | string): Promise<SupabaseClient> {
  const env = e2eEnv();
  const email = who in accounts ? accounts[who as Role] : who;
  const client = createClient(env.supabaseUrl, env.anonKey, { auth: { persistSession: false } });
  const before = await knownMessages(email);
  const sent = await client.auth.signInWithOtp({ email });
  if (sent.error) throw new Error(sent.error.message);
  const token = await waitForCode(email, before);
  const verified = await client.auth.verifyOtp({ email, token, type: "email" });
  if (verified.error) throw new Error(verified.error.message);
  // The app does this on login: staff invited by email are attached to their event.
  await client.rpc("claim_invites");
  return client;
}

export async function rpc(client: SupabaseClient, name: string, args: Record<string, unknown>) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data;
}

export type Battle = {
  id: string;
  slot: number;
  entry_a: string | null;
  entry_b: string | null;
  status: string;
  winner: string | null;
};

/** A seeded bracket for these dancers (4, 8, 16 or 32). The organizer seeds it, like in the app. */
export async function seedBracket(dancers: Dancer[], categoryId: string = ids.oneVone) {
  const db = admin();
  const stage = await must(
    db
      .from("stages")
      .insert({ category_id: categoryId, kind: "bracket", position: 0 })
      .select("id")
      .single(),
  );
  const organizer = await signedIn("organizer");
  await rpc(organizer, "seed_bracket", {
    p_stage: stage.id,
    p_entries: dancers.map((d) => d.entryId),
  });
  return { stageId: stage.id, organizer };
}

export async function battlesOf(stageId: string): Promise<Battle[]> {
  return must(
    admin()
      .from("battles")
      .select("id, slot, entry_a, entry_b, status, winner")
      .eq("stage_id", stageId)
      .order("slot"),
  );
}

/** n more judges on the event (accounts stay between runs; the event staff rows are cleared). */
export async function addJudges(n: number): Promise<string[]> {
  const db = admin();
  const emails: string[] = [];
  for (let i = 1; i <= n; i++) {
    const email = `e2e-judge-${i}@battlekrew.test`;
    await db.auth.admin.createUser({ id: extraJudgeId(i), email, email_confirm: true });
    await must(
      db
        .from("event_staff")
        .insert({
          event_id: ids.event,
          user_id: extraJudgeId(i),
          invited_email: email,
          role: "judge",
          status: "active",
        })
        .select("id")
        .single(),
    );
    emails.push(email);
  }
  return emails;
}

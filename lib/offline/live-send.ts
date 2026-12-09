// Sends the judge's outbox items to the database (JDG-3). The outbox calls this again until it
// resolves, so it only rejects for trouble that a retry can fix: no network, or a login that
// needs refreshing. An answer from the database that says "no" is final and is dropped, or the
// whole queue would stall behind it.
import { getSupabase } from "@/lib/supabase/client";
import type { OutboxItem } from "./outbox";

/** Errors the database raises on purpose (permission, missing row, bad value): never retried. */
const final = (code: string | undefined) => /^(42|P0|22|23)/.test(code ?? "");

export async function liveSend(item: OutboxItem) {
  const db = await getSupabase();
  const p = item.payload;
  const { error } =
    item.kind === "vote"
      ? await db.rpc("submit_vote", {
          p_battle: String(p.battleId),
          p_round: Number(p.round),
          p_choice: String(p.choice),
          p_client_id: item.clientId,
        })
      : item.kind === "score"
        ? await db.rpc("submit_scores", {
            p_entry: String(p.entryId),
            p_stage: String(p.stageId),
            p_scores: p.scores as Record<string, number>,
            p_client_id: item.clientId,
          })
        : await db.rpc("submit_audition_decision", {
            p_entry: String(p.entryId),
            p_stage: String(p.stageId),
            p_decision: p.decision as Record<string, string | number>,
            p_client_id: item.clientId,
          });
  // `saved`, `duplicate`, `already`, `updated` and `late` all come back as normal answers: nothing
  // to retry.
  if (error && !final(error.code)) throw new Error(error.message);
}

// The logic behind the payment and ticket server actions (PAY-1, PAY-2, TIX-1). The actions in
// app/**/actions.ts call these with the logged-in person's Supabase client, so row-level security
// and the SQL functions still decide who may do what; this only checks the input and keeps the
// ticket secret on the server. Tested with a fake client in actions-core.test.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import { type ActionResult, fail, fromDbError, ok } from "@/lib/actions/result";
import type { Database } from "@/lib/supabase/types";
import { deriveTicketToken, hashTicketToken, ticketLink } from "@/lib/tickets/token";
import {
  entryInput,
  paymentInput,
  proofUrlInput,
  rejectPaymentInput,
  submitPaymentInput,
} from "@/lib/validation/payment-actions";

type Db = SupabaseClient<Database>;

/** Signed links to a payment screenshot last 5 minutes, then stop working (security rules). */
export const PROOF_LINK_SECONDS = 300;

const firstMessage = (error: { issues: readonly { message: string }[] }) =>
  error.issues[0]?.message ?? "Check the details and try again.";

/** PAY-1: the dancer sends the UTR and the screenshot they already uploaded. */
export async function submitPayment(
  db: Db,
  input: unknown,
): Promise<ActionResult<{ paymentId: string }>> {
  const parsed = submitPaymentInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const { data, error } = await db.rpc("submit_payment", {
    p_entry: parsed.data.entryId,
    p_utr: parsed.data.utr,
    p_proof_path: parsed.data.proofPath,
  });
  if (error) return fromDbError(error);
  return ok({ paymentId: data });
}

/**
 * PAY-2, TIX-1: approve the payment and issue the ticket. The ticket's QR token is made here from
 * the secret; the database gets only its sha256, never the token or the secret. Safe to repeat: if
 * the payment was already approved the existing ticket comes back.
 */
export async function approvePayment(
  db: Db,
  ticketSecret: string,
  input: unknown,
): Promise<ActionResult<{ ticketId: string }>> {
  const parsed = paymentInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const ticketId = crypto.randomUUID();
  const tokenHash = await hashTicketToken(await deriveTicketToken(ticketSecret, ticketId));
  const { data, error } = await db.rpc("approve_payment", {
    p_payment: parsed.data.paymentId,
    p_ticket: ticketId,
    p_token_hash: tokenHash,
  });
  if (error) return fromDbError(error);
  return ok({ ticketId: data });
}

export async function rejectPayment(db: Db, input: unknown): Promise<ActionResult> {
  const parsed = rejectPaymentInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const { error } = await db.rpc("reject_payment", {
    p_payment: parsed.data.paymentId,
    p_reason: parsed.data.reason,
  });
  return error ? fromDbError(error) : ok(null);
}

/** The 30 second undo after an approval or a rejection. */
export async function undoPaymentDecision(db: Db, input: unknown): Promise<ActionResult> {
  const parsed = paymentInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const { error } = await db.rpc("undo_payment_decision", { p_payment: parsed.data.paymentId });
  return error ? fromDbError(error) : ok(null);
}

/** A 5 minute link to a screenshot. Storage rules let only the dancer and the approvers read it. */
export async function proofUrl(db: Db, input: unknown): Promise<ActionResult<{ url: string }>> {
  const parsed = proofUrlInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const { data, error } = await db.storage
    .from("payment-proofs")
    .createSignedUrl(parsed.data.proofPath, PROOF_LINK_SECONDS);
  if (error || !data) return fail("We could not open this screenshot. Refresh and try again.");
  return ok({ url: data.signedUrl });
}

/** TIX-1: what the wallet's QR holds. Only the entry's own dancer gets a ticket id to start from. */
export async function walletLink(
  db: Db,
  ticketSecret: string,
  appUrl: string,
  input: unknown,
): Promise<ActionResult<{ link: string }>> {
  const parsed = entryInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const { data, error } = await db.rpc("my_ticket", { p_entry: parsed.data.entryId });
  if (error) return fromDbError(error);
  return ok({ link: ticketLink(appUrl, await deriveTicketToken(ticketSecret, data)) });
}

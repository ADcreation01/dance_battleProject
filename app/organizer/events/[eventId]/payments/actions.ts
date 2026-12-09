"use server";

// PAY-2: the approval queue's server actions. The checks live in lib/payments/actions-core.ts and
// in the SQL functions, which re-check the caller's role on the event for every call.
import { fail } from "@/lib/actions/result";
import {
  approvePayment as approve,
  proofUrl as signProof,
  rejectPayment as reject,
  undoPaymentDecision as undo,
} from "@/lib/payments/actions-core";
import { createSupabaseServer } from "@/lib/supabase/server";

const SECRET_MISSING = "Approvals are not set up yet. Ask the Battlekrew team to finish the setup.";

export async function approvePaymentAction(input: unknown) {
  const secret = process.env.TICKET_SECRET;
  if (!secret) return fail(SECRET_MISSING);
  return approve(await createSupabaseServer(), secret, input);
}

export async function rejectPaymentAction(input: unknown) {
  return reject(await createSupabaseServer(), input);
}

export async function undoPaymentDecisionAction(input: unknown) {
  return undo(await createSupabaseServer(), input);
}

export async function paymentProofUrlAction(input: unknown) {
  return signProof(await createSupabaseServer(), input);
}

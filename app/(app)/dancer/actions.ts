"use server";

// PAY-1 and TIX-1: the dancer's server actions. The screenshot is compressed and uploaded from the
// browser straight to the private payment-proofs bucket (storage rules allow only the entry's own
// folder); these then record the payment and make the ticket QR.
import { fail } from "@/lib/actions/result";
import { submitPayment as submit, walletLink as wallet } from "@/lib/payments/actions-core";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function submitPaymentAction(input: unknown) {
  return submit(await createSupabaseServer(), input);
}

/** The link the ticket's QR holds. Made fresh each time, so the wallet works for as long as the ticket does. */
export async function ticketLinkAction(input: unknown) {
  const secret = process.env.TICKET_SECRET;
  const appUrl = process.env.APP_URL;
  if (!secret || !appUrl)
    return fail("Tickets are not set up yet. Ask the Battlekrew team to finish the setup.");
  return wallet(await createSupabaseServer(), secret, appUrl, input);
}

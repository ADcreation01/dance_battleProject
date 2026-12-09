// What the payment and ticket server actions accept (PAY-1, PAY-2, TIX-1). The browser checks the
// same shapes for quick feedback; the server checks again because the browser can be bypassed.
import * as z from "zod/mini";
import { digitsOnly } from "./registration";

const id = z.uuid("Something is wrong with this request. Refresh the page and try again.");

export const entryInput = z.object({ entryId: id });
export const paymentInput = z.object({ paymentId: id });

export const submitPaymentInput = z.object({
  entryId: id,
  utr: z
    .string()
    .check(
      z.overwrite(digitsOnly),
      z.regex(/^\d{12}$/, "Enter the 12-digit UTR from your UPI app."),
    ),
  /** `<entry id>/<file name>` in the payment-proofs bucket. */
  proofPath: z
    .string()
    .check(
      z.maxLength(200, "Upload the payment screenshot again."),
      z.regex(/^[0-9a-f-]{36}\/[\w.-]{1,100}$/i, "Upload the payment screenshot again."),
    ),
});

export const rejectPaymentInput = z.object({
  paymentId: id,
  reason: z
    .string()
    .check(
      z.trim(),
      z.minLength(3, "Say why, so the dancer knows what to fix."),
      z.maxLength(140, "Keep the reason to 140 characters."),
    ),
});

export const proofUrlInput = z.object({
  proofPath: submitPaymentInput.shape.proofPath,
});

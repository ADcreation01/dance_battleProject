// AUTH-1: email code login. Supabase sends the code and limits how often (its OTP rate limits).
import * as z from "zod/mini";

export const emailSchema = z.object({
  email: z
    .string()
    .check(
      z.trim(),
      z.toLowerCase(),
      z.email("Enter a valid email, like name@example.com."),
      z.maxLength(254, "Use a shorter email."),
    ),
});

/** The code is six digits; people paste it with spaces. */
export const codeSchema = z.object({
  code: z.string().check(
    z.overwrite((value: string) => value.replace(/\s+/g, "")),
    z.regex(/^\d{6}$/, "Enter the 6-digit code from your email."),
  ),
});

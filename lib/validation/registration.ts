// Registration and payment forms (REG-1, REG-2, PAY-1). The same schemas will check the server
// actions in step 4. zod/mini keeps the page small.
import * as z from "zod/mini";
import { toIndianMobile } from "./lead";

const name = (message: string) =>
  z.string().check(z.trim(), z.minLength(2, message), z.maxLength(40, "Use a shorter name."));

export const registerSchema = z.object({
  /** Shown on the battle screen, so it stays short. */
  displayName: z
    .string()
    .check(
      z.trim(),
      z.minLength(2, "Add the name to show on screen."),
      z.maxLength(24, "Use 24 characters or fewer."),
    ),
  fullName: name("Enter your full name."),
  phone: z
    .string()
    .check(z.overwrite(toIndianMobile), z.regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.")),
  city: name("Enter your city."),
  agree: z.boolean().check(z.refine((value) => value, "Accept the event rules to continue.")),
});

export type RegisterInput = z.input<typeof registerSchema>;
export type Register = z.output<typeof registerSchema>;

export const digitsOnly = (value: string) => value.replace(/\D/g, "");

/** "402188736612" to "4021 8873 6612". */
export const formatUtr = (value: string) =>
  digitsOnly(value)
    .slice(0, 12)
    .replace(/(\d{4})(?=\d)/g, "$1 ");

export const isUtr = (value: string) => digitsOnly(value).length === 12;

/** What to tell the dancer while they type. */
export function utrHint(value: string) {
  const missing = 12 - digitsOnly(value).length;
  if (missing === 12) return "";
  return missing > 0 ? `${missing} more ${missing === 1 ? "digit" : "digits"}` : "";
}

/** The organizer applies from a dancer account (ORG-1). */
export const organizerApplicationSchema = z.object({
  name: name("Enter the organizer name."),
  city: name("Enter your city."),
  phone: z
    .string()
    .check(z.overwrite(toIndianMobile), z.regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.")),
  social: z.string().check(
    z.trim(),
    // The database takes up to 200 characters.
    z.maxLength(200, "Use a shorter link."),
    z.regex(/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$|^@[\w.]{2,30}$/i, "Add a link or @handle."),
  ),
  upiId: z
    .string()
    .check(z.trim(), z.regex(/^[\w.-]{2,}@[a-z]{2,}$/i, "Enter a UPI ID like name@bank.")),
});

export type OrganizerApplicationInput = z.input<typeof organizerApplicationSchema>;
export type OrganizerApplication = z.output<typeof organizerApplicationSchema>;

/** Inviting a crew member by email (PRO-2). */
export const inviteSchema = z.object({
  email: z
    .string()
    .check(z.trim(), z.toLowerCase(), z.email("Enter a valid email, like name@example.com.")),
});

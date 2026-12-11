// "Talk to us" form (PUB-4). The database checks the same limits (the leads table and submit_lead).
// zod/mini keeps the public page small.
import * as z from "zod/mini";
import { eventTypes } from "./event-types";

/** Accepts "+91 98450-12345" and similar, and keeps the 10 digits. */
export const toIndianMobile = (value: string) => {
  const digits = value.replace(/[\s()-]/g, "").replace(/^(\+91|91(?=\d{10}$)|0)/, "");
  return digits;
};

export const leadSchema = z.object({
  name: z
    .string()
    .check(z.trim(), z.minLength(2, "Enter your name."), z.maxLength(80, "Use a shorter name.")),
  phone: z
    .string()
    .check(z.overwrite(toIndianMobile), z.regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.")),
  city: z
    .string()
    .check(z.trim(), z.minLength(2, "Enter your city."), z.maxLength(60, "Use a shorter name.")),
  organization: z.string().check(z.trim(), z.maxLength(120, "Use a shorter name.")),
  eventType: z.enum(eventTypes, "Choose an event type."),
  /** "YYYY-MM-DD" or empty when not decided. */
  expectedDate: z.string().check(z.regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a date.")),
  message: z.string().check(z.trim(), z.maxLength(1000, "Keep it under 1000 characters.")),
  /** Hidden from people. Only bots fill it in. */
  website: z.string(),
});

export type LeadInput = z.input<typeof leadSchema>;
export type Lead = z.output<typeof leadSchema>;

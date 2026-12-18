// EVT-1, EVT-3: checks for each wizard step. zod/mini keeps it small, and it loads only when
// someone taps Next. The same rules will check the server action in step 4.
import * as z from "zod/mini";
import { judgeErrors } from "@/lib/events/judge-profile";
import { JUDGING_NOTE_MAX, PRIZE_MAX } from "@/lib/events/judging-text";
import {
  audienceIssues,
  scheduleIssues,
  type CategoryDraft,
  type EventDraft,
} from "@/lib/events/draft";
import { styleIssue } from "@/lib/events/styles";
import { inviteSchema } from "./registration";

const text = (min: number, message: string, max = 80) =>
  z.string().check(z.trim(), z.minLength(min, message), z.maxLength(max, "Use a shorter text."));

const dateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const detailsSchema = z.object({
  title: text(3, "Enter the event name, at least 3 letters."),
  date: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the event date.")),
  time: z.string().check(z.regex(/^\d{2}:\d{2}$/, "Choose the start time.")),
  endsAt: z.string().check(z.regex(dateTime, "Choose when the event ends.")),
  salesOpenAt: z.string().check(z.regex(dateTime, "Choose when tickets open.")),
  salesCloseAt: z.string().check(z.regex(dateTime, "Choose when tickets close.")),
  venue: text(2, "Add the venue."),
  city: text(2, "Add the city.", 60),
  about: z.string().check(z.trim(), z.maxLength(600, "Keep it under 600 characters.")),
});

const whole = (message: string) => z.refine((n) => Number.isInteger(n), message);

export const categorySchema = z.object({
  name: text(2, "Name the category."),
  priceRupees: z
    .number()
    .check(
      whole("Enter a whole number of rupees."),
      z.gte(0, "Price cannot be negative."),
      z.lte(100000, "Price is too high."),
    ),
  capacity: z
    .number()
    .check(
      whole("Enter a whole number of seats."),
      z.gte(1, "Allow at least 1 seat."),
      z.lte(5000, "Seats cannot be more than 5000."),
    ),
});

export const formatSchema = z.object({
  entrySize: z
    .number()
    .check(
      whole("Enter a whole number."),
      z.gte(1, "At least 1 dancer."),
      z.lte(30, "At most 30 dancers."),
    ),
  rounds: z
    .number()
    .check(
      whole("Enter a whole number."),
      z.gte(0, "Cannot be negative."),
      z.lte(9, "At most 9 rounds."),
    ),
  judges: z
    .number()
    .check(
      whole("Enter a whole number."),
      z.gte(0, "Cannot be negative."),
      z.lte(9, "At most 9 judges."),
    ),
});

export type Errors = Record<string, string>;

function collect(
  errors: Errors,
  prefix: string,
  result: { success: boolean; error?: z.core.$ZodError },
) {
  if (result.success || !result.error) return;
  for (const issue of result.error.issues) {
    const key = `${prefix}${String(issue.path[0] ?? "")}`;
    errors[key] ??= issue.message;
  }
}

/** Returns what is wrong on this step, keyed by field. Empty means the step can move on. */
export function checkStep(step: number, draft: EventDraft): Errors {
  const errors: Errors = {};
  if (step === 1) {
    collect(errors, "", detailsSchema.safeParse(draft));
    for (const [field, message] of Object.entries(scheduleIssues(draft))) {
      errors[field] ??= message;
    }
    if (draft.venueLat === null || draft.venueLng === null) {
      errors.venuePin = "Pick the venue on the map: search for it, or tap the map.";
    }
  }
  if (step === 2) {
    if (draft.categories.length === 0) errors.categories = "Add at least one category.";
    for (const c of draft.categories) {
      collect(errors, `${c.id}.`, categorySchema.safeParse(c));
      const style = styleIssue(c.style);
      if (style) errors[`${c.id}.style`] = style;
      if (c.ageMin !== null && c.ageMax !== null && c.ageMin > c.ageMax) {
        errors[`${c.id}.ageMax`] = "The top age must be at least the lowest age.";
      }
    }
  }
  if (step === 2 && draft.audience.on) {
    const issues = audienceIssues(draft.audience);
    if (issues.length) errors.audience = issues[0]!;
  }
  if (step === 3) {
    for (const c of draft.categories) {
      collect(errors, `${c.id}.`, formatSchema.safeParse(c));
      if (c.prizes.some((p) => p.length > PRIZE_MAX)) {
        errors[`${c.id}.prizes`] = `Keep each prize under ${PRIZE_MAX} characters.`;
      }
      if (c.judgingNote.length > JUDGING_NOTE_MAX) {
        errors[`${c.id}.judgingNote`] = `Keep it under ${JUDGING_NOTE_MAX} characters.`;
      }
    }
  }
  if (step === 4) {
    for (const j of draft.judges) {
      for (const [field, message] of Object.entries(judgeErrors(j))) {
        errors[`judge.${j.id}.${field}`] = message;
      }
    }
    draft.judgeEmails.forEach((email, i) => {
      if (!inviteSchema.safeParse({ email }).success) {
        errors[`email.${i}`] = "Enter a valid email, like name@example.com.";
      }
    });
  }
  return errors;
}

/** The errors of one judge from a step's error list, keyed by field name. */
export function judgeFieldErrors(errors: Errors, id: string): Record<string, string> {
  const prefix = `judge.${id}.`;
  return Object.fromEntries(
    Object.entries(errors)
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, message]) => [key.slice(prefix.length), message]),
  );
}

export type { CategoryDraft };

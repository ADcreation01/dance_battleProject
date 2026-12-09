// Creating a crew (PRO-2). zod/mini keeps the page small.
import * as z from "zod/mini";

export const crewSchema = z.object({
  name: z
    .string()
    .check(
      z.trim(),
      z.minLength(2, "Enter the crew name."),
      z.maxLength(30, "Use 30 characters or fewer."),
    ),
  city: z
    .string()
    .check(
      z.trim(),
      z.minLength(2, "Enter the crew's city."),
      z.maxLength(40, "Use a shorter name."),
    ),
});

export type CrewInput = z.input<typeof crewSchema>;
export type CrewDetails = z.output<typeof crewSchema>;

export const crewStyles = [
  "Breaking",
  "Hip-hop",
  "Popping",
  "Locking",
  "Krump",
  "Contemporary",
] as const;

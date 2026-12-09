// What the gate's server actions accept (TIX-2, TIX-3).
import * as z from "zod/mini";

const id = z.uuid("Something is wrong with this request. Refresh the page and try again.");
const scan = z
  .string()
  .check(
    z.trim(),
    z.minLength(1, "Scan the ticket again."),
    z.maxLength(300, "Scan the ticket again."),
  );

export const scanInput = z.object({ eventId: id, scan });

export const syncInput = z.object({
  eventId: id,
  // The database takes up to 500 at a time.
  scans: z
    .array(z.object({ scan, scannedAt: z.iso.datetime({ offset: true }) }))
    .check(z.maxLength(500, "Send up to 500 scans at a time.")),
});

export const eventInput = z.object({ eventId: id });

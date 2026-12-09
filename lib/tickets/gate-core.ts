// TIX-2, TIX-3: the gate's server actions. A scan is the ticket link or the bare token; the server
// hashes it and the database only ever sees the sha256. Raw tokens are never logged or stored.
import type { SupabaseClient } from "@supabase/supabase-js";
import { type ActionResult, fail, fromDbError, ok } from "@/lib/actions/result";
import type { Database } from "@/lib/supabase/types";
import { eventInput, scanInput, syncInput } from "@/lib/validation/gate-actions";
import type { ScanResult, Ticket } from "./check-in";
import { hashTicketToken, tokenFromScan } from "./token";

type Db = SupabaseClient<Database>;

export type CheckInResult = {
  result: "valid" | "already" | "not_approved" | "wrong_event" | "invalid";
  name?: string;
  category?: string;
  at?: string;
};

const firstMessage = (error: { issues: readonly { message: string }[] }) =>
  error.issues[0]?.message ?? "Check the details and try again.";

const NOT_A_TICKET: CheckInResult = { result: "invalid" };

async function hashScan(raw: string) {
  const token = tokenFromScan(raw);
  return token ? hashTicketToken(token) : null;
}

/** For a ticket picked from the gate list by name: the list already holds the hash. */
export async function checkInByHash(
  db: Db,
  eventId: string,
  tokenHash: string,
): Promise<ActionResult<CheckInResult>> {
  const { data, error } = await db.rpc("check_in", { p_event: eventId, p_token_hash: tokenHash });
  if (error) return fromDbError(error);
  return ok(data as CheckInResult);
}

export async function checkIn(db: Db, input: unknown): Promise<ActionResult<CheckInResult>> {
  const parsed = scanInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const hash = await hashScan(parsed.data.scan);
  if (!hash) return ok(NOT_A_TICKET);
  return checkInByHash(db, parsed.data.eventId, hash);
}

export async function undoCheckInByHash(
  db: Db,
  eventId: string,
  tokenHash: string,
): Promise<ActionResult> {
  const { error } = await db.rpc("undo_check_in", { p_event: eventId, p_token_hash: tokenHash });
  return error ? fromDbError(error) : ok(null);
}

export async function undoCheckIn(db: Db, input: unknown): Promise<ActionResult> {
  const parsed = scanInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const hash = await hashScan(parsed.data.scan);
  if (!hash) return fail("That is not a Battlekrew ticket. Scan it again.");
  return undoCheckInByHash(db, parsed.data.eventId, hash);
}

/** The gate screen's own result shape, from what `check_in` answered. */
export function toScanResult(r: CheckInResult): ScanResult {
  const ticket = (approved: boolean): Ticket => ({
    code: "",
    entryId: "",
    name: r.name ?? "",
    categoryId: "",
    categoryName: r.category,
    approved,
    ...(r.at ? { checkedInAt: r.at } : {}),
  });
  switch (r.result) {
    case "valid":
      return { kind: "valid", ticket: ticket(true) };
    case "already":
      return { kind: "already", ticket: ticket(true) };
    case "not_approved":
      return { kind: "not_approved", ticket: ticket(false) };
    case "wrong_event":
      return { kind: "wrong_event" };
    default:
      return { kind: "invalid" };
  }
}

/** Scans made offline, sent when the phone is back online. Earliest scan wins in the database. */
export async function syncCheckIns(
  db: Db,
  input: unknown,
): Promise<ActionResult<{ applied: number; skipped: number }>> {
  const parsed = syncInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const items: { token_hash: string; scanned_at: string }[] = [];
  let unreadable = 0;
  for (const s of parsed.data.scans) {
    const hash = await hashScan(s.scan);
    if (hash) items.push({ token_hash: hash, scanned_at: s.scannedAt });
    else unreadable += 1;
  }
  const { data, error } = await db.rpc("sync_check_ins", {
    p_event: parsed.data.eventId,
    p_items: items,
  });
  if (error) return fromDbError(error);
  const counts = data as { applied: number; skipped: number };
  return ok({ applied: counts.applied, skipped: counts.skipped + unreadable });
}

/** The list the gate keeps on the phone for offline checks: hashes, names and who is in already. */
export async function gateList(db: Db, input: unknown) {
  const parsed = eventInput.safeParse(input);
  if (!parsed.success) return fail(firstMessage(parsed.error));
  const { data, error } = await db.rpc("gate_list", { p_event: parsed.data.eventId });
  return error ? fromDbError(error) : ok(data);
}

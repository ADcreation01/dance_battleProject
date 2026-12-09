// TIX-2 and TIX-3: the gate check. Pure, so the same rules run on the phone against the cached
// list and, from step 4, in the `check_in` SQL function.

export type Ticket = {
  /** For example "BK-WC26-0042". */
  code: string;
  entryId: string;
  name: string;
  categoryId: string;
  /** Only approved entries are on the gate list; others are known by code for a clear message. */
  approved: boolean;
  /** Set when the category is not in the sample data, for example a result from the database. */
  categoryName?: string;
  checkedInAt?: string;
  checkedInBy?: string;
};

export type ScanResult =
  | { kind: "valid"; ticket: Ticket }
  | { kind: "already"; ticket: Ticket }
  | { kind: "not_approved"; ticket: Ticket }
  | { kind: "wrong_event" }
  | { kind: "invalid" }
  /** The check could not run, for example with no network. Say what to do. */
  | { kind: "error"; message: string };

/** What the camera or the keyboard gave us: a code, or a ticket link ending in the code. */
export function normalizeCode(input: string): string {
  const last = input.trim().split(/[/?#]/).filter(Boolean).pop() ?? "";
  return last.replace(/\s+/g, "").toUpperCase();
}

const FORMAT = /^BK-[A-Z0-9]{2,4}-\d{4}$/;

/** The part between the dashes, for example "WC26". */
const eventPart = (code: string) => code.split("-")[1];

/** Finds a ticket by code, or by a name the staff typed when the QR will not scan. */
export function findTicket(list: readonly Ticket[], input: string): Ticket | undefined {
  const code = normalizeCode(input);
  const byCode = list.find((t) => t.code === code);
  if (byCode) return byCode;
  const name = input.trim().toLowerCase();
  if (name.length < 3) return undefined;
  const matches = list.filter((t) => t.name.toLowerCase().includes(name));
  // Two people with a similar name: do not guess.
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Checks one ticket in. Scanning the same ticket again changes nothing and says when it was
 * first scanned, so two phones at two gates agree.
 */
export function scan(
  list: readonly Ticket[],
  input: string,
  eventCode: string,
  at: string,
  by: string,
): { result: ScanResult; list: readonly Ticket[] } {
  const ticket = findTicket(list, input);
  if (!ticket) {
    const code = normalizeCode(input);
    const result: ScanResult =
      FORMAT.test(code) && eventPart(code) !== eventCode
        ? { kind: "wrong_event" }
        : { kind: "invalid" };
    return { result, list };
  }
  if (!ticket.approved) return { result: { kind: "not_approved", ticket }, list };
  if (ticket.checkedInAt) return { result: { kind: "already", ticket }, list };

  const checked: Ticket = { ...ticket, checkedInAt: at, checkedInBy: by };
  return {
    result: { kind: "valid", ticket: checked },
    list: list.map((t) => (t.code === ticket.code ? checked : t)),
  };
}

/** TIX-3: an organizer can take a check-in back, for example after a scan at the wrong door. */
export function undoCheckIn(list: readonly Ticket[], code: string): readonly Ticket[] {
  return list.map((t) =>
    t.code === code ? { ...t, checkedInAt: undefined, checkedInBy: undefined } : t,
  );
}

export function countCheckedIn(list: readonly Ticket[], categoryId?: string) {
  const own = categoryId ? list.filter((t) => t.categoryId === categoryId) : list;
  return {
    checkedIn: own.filter((t) => t.checkedInAt).length,
    total: own.filter((t) => t.approved).length,
  };
}

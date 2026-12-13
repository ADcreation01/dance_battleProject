// PAY-2: what an approver checks before approving, and the reasons they can give for a rejection.

export type PaymentItem = {
  /** The entry id, for example "bk-0042". */
  id: string;
  name: string;
  categoryId: string;
  /** Every category the payment covers, when it covers more than one. */
  categoryIds?: string[];
  /** What the categories cost together, in paise. */
  expectedPaise: number;
  /** What the dancer says they paid, in paise. */
  paidPaise: number;
  /** 12 digits. */
  utr: string;
  submittedAt: string;
  /** The entry number printed on the ticket, once the entry is in the database. */
  entryNo?: number;
  /** The screenshot in the private payment-proofs bucket. Sample payments have none. */
  proofPath?: string;
};

/** Money already approved, or in the queue, that carries a UTR. */
export type KnownUtr = { utr: string; entryId: string; name: string };

export type Checks = {
  amount: "match" | "mismatch";
  /** The other entry that already used this UTR, if any. */
  duplicate: KnownUtr | null;
  /** Anything the approver should look at twice. */
  flagged: boolean;
};

/** Every category a payment covers: the first when it has no list. */
export const categoryIdsOfPayment = (item: PaymentItem) =>
  item.categoryIds && item.categoryIds.length > 0 ? item.categoryIds : [item.categoryId];

export function reviewChecks(item: PaymentItem, known: readonly KnownUtr[]): Checks {
  const amount = item.paidPaise === item.expectedPaise ? "match" : "mismatch";
  const duplicate = known.find((k) => k.utr === item.utr && k.entryId !== item.id) ?? null;
  return { amount, duplicate, flagged: amount === "mismatch" || duplicate !== null };
}

export const rejectPresets = [
  "Amount mismatch",
  "Duplicate UTR",
  "Unreadable screenshot",
  "Wrong account",
] as const;

export const reasonMaxLength = 140;

/** A reason is a preset or free text, and is always needed to reject. */
export function cleanReason(input: string): string | null {
  const reason = input.replace(/\s+/g, " ").trim();
  return reason.length === 0 ? null : reason.slice(0, reasonMaxLength);
}

/** "4021 8873 6612" for reading a UTR against a bank statement. */
export const groupUtr = (utr: string) => utr.replace(/(\d{4})(?=\d)/g, "$1 ");

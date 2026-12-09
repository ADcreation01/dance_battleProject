// Sample payments, tickets and show order for the organizer and staff screens. Step 4 replaces
// this with the payments, tickets and battles tables. Names and numbers are made up.
import type { KnownUtr, PaymentItem } from "@/lib/payments/review";
import type { Ticket } from "@/lib/tickets/check-in";
import { categoriesOf } from "./data";

const iso = (time: string) => `2026-11-26T${time}:00Z`;
const fee = { "wc-1v1-breaking": 30000, "wc-crew-5v5": 150000, "wc-solo-stage": 50000 } as const;

const item = (
  n: number,
  name: string,
  categoryId: keyof typeof fee,
  utr: string,
  time: string,
  paidPaise: number = fee[categoryId],
): PaymentItem => ({
  id: `bk-${String(n).padStart(4, "0")}`,
  name,
  categoryId,
  expectedPaise: fee[categoryId],
  paidPaise,
  utr,
  submittedAt: iso(time),
});

/** Newest first, as the approver sees them. Times are UTC: 08:32 is 14:02 IST. */
export const paymentSeed: readonly PaymentItem[] = [
  item(71, "Kid Flux", "wc-1v1-breaking", "402188736612", "08:32"),
  item(72, "Groove Theory", "wc-crew-5v5", "339811027745", "08:28"),
  item(73, "Anaya", "wc-solo-stage", "552099810834", "08:21"),
  item(74, "Echo", "wc-1v1-breaking", "771200458821", "08:17"),
  item(75, "Mihika", "wc-solo-stage", "661122904418", "08:10", 40000),
  item(76, "Ozone Crew", "wc-crew-5v5", "740018835620", "07:52"),
  item(77, "Tara", "wc-solo-stage", "515520337719", "07:40"),
];

/** UTRs already used on approved entries, to catch a screenshot sent twice. */
export const knownUtrs: readonly KnownUtr[] = [
  { utr: "402188736612", entryId: "bk-0031", name: "Sly" },
];

/** Entries that were rejected, per category. Pending ones come from the queue. */
const rejectedBase: Record<string, number> = {
  "wc-1v1-breaking": 1,
  "wc-crew-5v5": 0,
  "wc-solo-stage": 2,
};

/** PAY-3: the money and counts for one category, from capacity and the queue. */
export function categoryFigures(categoryId: string, pending: number, rejectedNow = 0) {
  const category = categoriesOf("winter-clash").find((c) => c.id === categoryId)!;
  const registered = category.capacity - category.seatsLeft;
  const rejected = (rejectedBase[categoryId] ?? 0) + rejectedNow;
  const approved = Math.max(0, registered - rejected - pending);
  return {
    category,
    registered,
    approved,
    rejected,
    pending,
    approvedPaise: approved * category.pricePaise,
  };
}

// ---- Gate list ----------------------------------------------------------------------------

export const gateEventCode = "WC26";
export const gateCapacity = "Gate A";

const named: Record<number, string> = {
  31: "Sly",
  42: "Raze",
  43: "Nova",
  101: "Rhythm Republic",
  102: "Street Saints",
};
const startOf = { "wc-1v1-breaking": 1, "wc-crew-5v5": 101, "wc-solo-stage": 201 } as const;
const checkedBefore = { "wc-1v1-breaking": 30, "wc-crew-5v5": 6, "wc-solo-stage": 8 } as const;

const gateSeed = (): Ticket[] =>
  (Object.keys(startOf) as (keyof typeof startOf)[]).flatMap((categoryId) => {
    const pending = paymentSeed.filter((p) => p.categoryId === categoryId).length;
    const { approved } = categoryFigures(categoryId, pending);
    return Array.from({ length: approved }, (_, i) => {
      const n = startOf[categoryId] + i;
      const name =
        named[n] ??
        `${categoryId === "wc-crew-5v5" ? "Crew" : "Dancer"} ${String(n).padStart(4, "0")}`;
      const early = i < checkedBefore[categoryId] && !named[n];
      return {
        code: `BK-${gateEventCode}-${String(n).padStart(4, "0")}`,
        entryId: `bk-${String(n).padStart(4, "0")}`,
        name,
        categoryId,
        approved: true,
        ...(early
          ? {
              checkedInAt: `2026-12-08T0${5 + Math.floor(i / 12)}:${String(10 + (i % 12) * 4).padStart(2, "0")}:00Z`,
              checkedInBy: "Priya",
            }
          : {}),
      };
    });
  });

/** Approved ticket plus one still waiting for approval, so every red result can be shown. */
export const gateTickets: readonly Ticket[] = [
  ...gateSeed(),
  {
    code: `BK-${gateEventCode}-0074`,
    entryId: "bk-0074",
    name: "Echo",
    categoryId: "wc-1v1-breaking",
    approved: false,
  },
];

export const previewWrongEventCode = "BK-CC26-0057";

// ---- Run of show --------------------------------------------------------------------------

export type ShowItem = { id: string; label: string; title: string };

export const upNextSeed: readonly ShowItem[] = [
  { id: "n1", label: "Battle 4", title: "Blaze vs Echo" },
  { id: "n2", label: "Semi 1", title: "Kid Flux vs Viper" },
  { id: "n3", label: "Crew · Semi 2", title: "Groove Theory vs Ozone Crew" },
];

export const scheduleToday = [
  { time: "1:30 PM", label: "1v1 Top 8 · Battle 3", now: true },
  { time: "1:45 PM", label: "1v1 Top 8 · Battle 4" },
  { time: "2:00 PM", label: "Crew 5v5 · Semi finals" },
  { time: "3:30 PM", label: "Solo Stage · 10 entries" },
] as const;

export const judgesOnline = [
  { name: "Kaizen", voted: true },
  { name: "Lumen", voted: false },
  { name: "Mira K.", voted: true },
] as const;

// ---- Registrations list -------------------------------------------------------------------

export type RegistrationRow = {
  id: string;
  name: string;
  categoryId: string;
  status: "approved" | "pending_review" | "rejected";
  utr?: string;
  checkedIn: boolean;
};

const rejectedRows: RegistrationRow[] = [
  {
    id: "bk-0061",
    name: "Raze",
    categoryId: "wc-solo-stage",
    status: "rejected",
    utr: "402700015533",
    checkedIn: false,
  },
  {
    id: "bk-0062",
    name: "Viper",
    categoryId: "wc-1v1-breaking",
    status: "rejected",
    utr: "880011223344",
    checkedIn: false,
  },
  {
    id: "bk-0063",
    name: "Echo Crew",
    categoryId: "wc-solo-stage",
    status: "rejected",
    utr: "990011223344",
    checkedIn: false,
  },
];

/** Every entry for the sample event: approved from the gate list, waiting from the queue. */
export const registrationRows: readonly RegistrationRow[] = [
  ...gateTickets
    .filter((t) => t.approved)
    .map((t) => ({
      id: t.entryId,
      name: t.name,
      categoryId: t.categoryId,
      status: "approved" as const,
      checkedIn: Boolean(t.checkedInAt),
    })),
  ...paymentSeed.map((p) => ({
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    status: "pending_review" as const,
    utr: p.utr,
    checkedIn: false,
  })),
  ...rejectedRows,
];

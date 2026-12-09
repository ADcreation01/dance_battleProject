import { describe, expect, it } from "vitest";
import { type PaymentRow, toQueue } from "./payment-rows";

const row = (
  id: string,
  over: Partial<PaymentRow> = {},
  entry: Partial<PaymentRow["entries"]> = {},
): PaymentRow => ({
  id,
  utr: "402188736612",
  amount_paise: 30000,
  status: "submitted",
  reject_reason: null,
  created_at: "2026-12-09T08:00:00Z",
  reviewed_at: null,
  proof_path: `e-${id}/proof.jpg`,
  entries: {
    id: `e-${id}`,
    entry_no: 7,
    user_id: "u1",
    crew_id: null,
    category_id: "c1",
    categories: { price_paise: 30000 },
    ...entry,
  },
  ...over,
});
const names = { people: { u1: "Raze", u2: "Echo" }, crews: { k1: "Groove Theory" } };

describe("PAY-2 approval queue from the database", () => {
  it("lists submitted payments newest first with the dancer's name, price and screenshot", () => {
    const { pending } = toQueue(
      [row("a"), row("b", { created_at: "2026-12-09T09:00:00Z" }, { user_id: "u2" })],
      names,
    );
    expect(pending.map((p) => [p.id, p.name])).toEqual([
      ["b", "Echo"],
      ["a", "Raze"],
    ]);
    expect(pending[1]).toMatchObject({
      expectedPaise: 30000,
      paidPaise: 30000,
      entryNo: 7,
      proofPath: "e-a/proof.jpg",
    });
  });

  it("uses the crew name for a crew entry", () => {
    const { pending } = toQueue([row("a", {}, { user_id: null, crew_id: "k1" })], names);
    expect(pending[0]!.name).toBe("Groove Theory");
  });

  it("puts decided payments in Done with the reject reason, newest decision first", () => {
    const { pending, decided } = toQueue(
      [
        row("a", { status: "approved", reviewed_at: "2026-12-09T10:00:00Z" }),
        row("b", {
          status: "rejected",
          reject_reason: "Blurry",
          reviewed_at: "2026-12-09T11:00:00Z",
        }),
      ],
      names,
    );
    expect(pending).toEqual([]);
    expect(decided.map((d) => [d.item.id, d.decision, d.reason])).toEqual([
      ["b", "rejected", "Blurry"],
      ["a", "approved", undefined],
    ]);
  });

  it("remembers approved UTRs so a screenshot sent twice is caught", () => {
    const { known } = toQueue(
      [row("a", { status: "approved", reviewed_at: "2026-12-09T10:00:00Z" }), row("b")],
      names,
    );
    expect(known).toEqual([{ utr: "402188736612", entryId: "e-a", name: "Raze" }]);
  });
});

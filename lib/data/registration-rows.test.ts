import { describe, expect, it } from "vitest";
import { type EntryRow, toRegistration } from "./registration-rows";

const row = (over: Partial<EntryRow> = {}): EntryRow => ({
  id: "e1",
  entry_no: 42,
  category_id: "c1",
  status: "pending_payment",
  created_at: "2026-12-01T00:00:00Z",
  payments: [],
  tickets: null,
  ...over,
});

describe("REG-1, PAY-1 an entry as the dancer sees it", () => {
  it("starts as waiting for payment", () => {
    expect(toRegistration(row(), "Raze")).toMatchObject({
      id: "e1",
      entryNo: 42,
      displayName: "Raze",
      status: "pending_payment",
    });
  });

  it("is in review once a payment is sent, and shows the UTR", () => {
    const r = toRegistration(
      row({
        status: "pending_review",
        payments: [
          {
            utr: "402188736612",
            status: "submitted",
            reject_reason: null,
            created_at: "2026-12-02T00:00:00Z",
          },
        ],
      }),
      "Raze",
    );
    expect(r).toMatchObject({ status: "pending_review", utr: "402188736612" });
  });

  it("shows a rejected payment with its reason, though the database entry is back to waiting", () => {
    const r = toRegistration(
      row({
        payments: [
          {
            utr: "111111111111",
            status: "rejected",
            reject_reason: "Amount mismatch",
            created_at: "2026-12-02T00:00:00Z",
          },
        ],
      }),
      "Raze",
    );
    expect(r).toMatchObject({ status: "rejected", rejectReason: "Amount mismatch" });
  });

  it("uses the newest payment when there is history", () => {
    const r = toRegistration(
      row({
        status: "pending_review",
        payments: [
          {
            utr: "111111111111",
            status: "rejected",
            reject_reason: "Blurry",
            created_at: "2026-12-02T00:00:00Z",
          },
          {
            utr: "222222222222",
            status: "submitted",
            reject_reason: null,
            created_at: "2026-12-03T00:00:00Z",
          },
        ],
      }),
      "Raze",
    );
    expect(r).toMatchObject({ status: "pending_review", utr: "222222222222" });
    expect(r?.rejectReason).toBeUndefined();
  });

  it("approved entries carry their check-in time, from one ticket or a list", () => {
    const at = "2026-12-26T09:00:00Z";
    expect(
      toRegistration(row({ status: "approved", tickets: { id: "t", checked_in_at: at } }), "R")
        ?.checkedInAt,
    ).toBe(at);
    expect(
      toRegistration(row({ status: "approved", tickets: [{ id: "t", checked_in_at: at }] }), "R")
        ?.checkedInAt,
    ).toBe(at);
    expect(toRegistration(row({ status: "approved" }), "R")?.checkedInAt).toBeUndefined();
  });

  it("hides cancelled entries", () => {
    expect(toRegistration(row({ status: "cancelled" }), "R")).toBeNull();
  });
});

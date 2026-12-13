import { describe, expect, it } from "vitest";
import { type EntryRow, toRegistration, toRegistrations } from "./registration-rows";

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

describe("REG-1 several categories, one registration", () => {
  const lead = row({ id: "lead", category_id: "c1", entry_no: 7 });
  const second = row({
    id: "f1",
    category_id: "c2",
    lead_entry_id: "lead",
    created_at: "2026-12-01T00:00:02Z",
  });
  const third = row({
    id: "f2",
    category_id: "c3",
    lead_entry_id: "lead",
    created_at: "2026-12-01T00:00:01Z",
  });

  it("folds the later entries into the lead, in the order they were entered", () => {
    const list = toRegistrations([second, third, lead], "Raze");
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: "lead", categoryIds: ["c1", "c3", "c2"] });
  });

  it("leaves a single entry as it was", () => {
    const list = toRegistrations([lead], "Raze");
    expect(list).toHaveLength(1);
    expect(list[0]?.categoryIds).toBeUndefined();
  });

  it("leaves out a category that was dropped before paying", () => {
    const list = toRegistrations([lead, { ...second, status: "cancelled" }], "Raze");
    expect(list[0]?.categoryIds).toBeUndefined();
  });

  it("shows nothing when the whole registration was cancelled", () => {
    const list = toRegistrations(
      [
        { ...lead, status: "cancelled" },
        { ...second, status: "cancelled" },
      ],
      "Raze",
    );
    expect(list).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { cleanReason, groupUtr, reasonMaxLength, reviewChecks, type PaymentItem } from "./review";

const item: PaymentItem = {
  id: "bk-0070",
  name: "Kid Flux",
  categoryId: "wc-1v1-breaking",
  expectedPaise: 30000,
  paidPaise: 30000,
  utr: "402188736612",
  submittedAt: "2026-11-26T08:32:00Z",
};

describe("PAY-2 what the approver checks", () => {
  it("passes a matching amount and a new UTR", () => {
    expect(reviewChecks(item, [])).toEqual({ amount: "match", duplicate: null, flagged: false });
  });

  it("flags a payment that is not the fee", () => {
    const checks = reviewChecks({ ...item, paidPaise: 40000 }, []);
    expect(checks.amount).toBe("mismatch");
    expect(checks.flagged).toBe(true);
  });

  it("flags a UTR already used by another entry and names it", () => {
    const other = { utr: item.utr, entryId: "bk-0031", name: "Sly" };
    const checks = reviewChecks(item, [other]);
    expect(checks.duplicate).toEqual(other);
    expect(checks.flagged).toBe(true);
  });

  it("does not flag an entry against its own UTR", () => {
    expect(
      reviewChecks(item, [{ utr: item.utr, entryId: item.id, name: "Kid Flux" }]).flagged,
    ).toBe(false);
  });
});

describe("PAY-2 reject reason", () => {
  it("is required", () => {
    expect(cleanReason("")).toBeNull();
    expect(cleanReason("   ")).toBeNull();
  });

  it("is tidied and capped", () => {
    expect(cleanReason("  Amount   mismatch ")).toBe("Amount mismatch");
    expect(cleanReason("x".repeat(500))).toHaveLength(reasonMaxLength);
  });
});

describe("PAY-2 UTR display", () => {
  it("groups digits in fours", () => {
    expect(groupUtr("402188736612")).toBe("4021 8873 6612");
  });
});

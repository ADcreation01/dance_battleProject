import { describe, expect, it } from "vitest";
import {
  paymentInput,
  proofUrlInput,
  rejectPaymentInput,
  submitPaymentInput,
} from "./payment-actions";

const uuid = "11111111-2222-4333-8444-555555555555";

describe("PAY-1 submit payment input", () => {
  const good = { entryId: uuid, utr: "4021 8873 6612", proofPath: `${uuid}/proof.jpg` };

  it("accepts a UTR typed with spaces and keeps the digits", () => {
    expect(submitPaymentInput.safeParse(good).data?.utr).toBe("402188736612");
  });

  it("asks for 12 digits", () => {
    const result = submitPaymentInput.safeParse({ ...good, utr: "1234" });
    expect(result.error?.issues[0]?.message).toBe("Enter the 12-digit UTR from your UPI app.");
  });

  it("refuses a screenshot path that could point somewhere else", () => {
    for (const proofPath of ["../etc/passwd", `${uuid}/../x.jpg`, "x.jpg", `${uuid}/a/b.jpg`]) {
      expect(submitPaymentInput.safeParse({ ...good, proofPath }).success).toBe(false);
      expect(proofUrlInput.safeParse({ proofPath }).success).toBe(false);
    }
  });

  it("refuses an id that is not a uuid", () => {
    expect(submitPaymentInput.safeParse({ ...good, entryId: "bk-0042" }).success).toBe(false);
  });
});

describe("PAY-2 review input", () => {
  it("needs a payment id", () => {
    expect(paymentInput.safeParse({ paymentId: uuid }).success).toBe(true);
    expect(paymentInput.safeParse({ paymentId: "" }).success).toBe(false);
  });

  it("needs a reason of 3 to 140 characters, trimmed", () => {
    expect(
      rejectPaymentInput.safeParse({ paymentId: uuid, reason: "  Duplicate UTR " }).data,
    ).toEqual({
      paymentId: uuid,
      reason: "Duplicate UTR",
    });
    expect(rejectPaymentInput.safeParse({ paymentId: uuid, reason: "no" }).success).toBe(false);
    expect(rejectPaymentInput.safeParse({ paymentId: uuid, reason: "x".repeat(141) }).success).toBe(
      false,
    );
  });
});

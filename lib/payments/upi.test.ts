import { describe, expect, it } from "vitest";
import { upiLink } from "./upi";

describe("REG-1 UPI deep link", () => {
  const link = upiLink({
    upiId: "stagenight@okhdfcbank",
    payee: "Stage Night Collective",
    amountPaise: 30000,
    note: "BK-WC26-0042",
  });

  it("opens a UPI app with the exact amount in rupees", () => {
    const url = new URL(link);
    expect(url.protocol).toBe("upi:");
    expect(url.searchParams.get("pa")).toBe("stagenight@okhdfcbank");
    expect(url.searchParams.get("am")).toBe("300.00");
    expect(url.searchParams.get("cu")).toBe("INR");
  });

  it("keeps paise and escapes the payee name", () => {
    const url = new URL(upiLink({ upiId: "a@b", payee: "A & B", amountPaise: 150050, note: "x" }));
    expect(url.searchParams.get("am")).toBe("1500.50");
    expect(url.searchParams.get("pn")).toBe("A & B");
  });
});

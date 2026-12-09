import { describe, expect, it } from "vitest";
import { findTicket } from "@/lib/tickets/check-in";
import { categoryFigures, gateTickets, paymentSeed } from "./organizer";

describe("PAY-3 sample figures add up", () => {
  it("splits each category into approved, pending and rejected", () => {
    for (const id of ["wc-1v1-breaking", "wc-crew-5v5", "wc-solo-stage"]) {
      const pending = paymentSeed.filter((p) => p.categoryId === id).length;
      const f = categoryFigures(id, pending);
      expect(f.approved + f.pending + f.rejected).toBe(f.registered);
      expect(f.approvedPaise).toBe(f.approved * f.category.pricePaise);
    }
  });
});

describe("TIX-2 sample gate list", () => {
  it("has one approved ticket per approved entry, so counts match the overview", () => {
    const approved = ["wc-1v1-breaking", "wc-crew-5v5", "wc-solo-stage"].reduce(
      (sum, id) =>
        sum + categoryFigures(id, paymentSeed.filter((p) => p.categoryId === id).length).approved,
      0,
    );
    expect(gateTickets.filter((t) => t.approved)).toHaveLength(approved);
  });

  it("holds the dancer's own ticket, not yet scanned, and a ticket still waiting for approval", () => {
    expect(findTicket(gateTickets, "BK-WC26-0042")).toMatchObject({ name: "Raze", approved: true });
    expect(findTicket(gateTickets, "BK-WC26-0042")?.checkedInAt).toBeUndefined();
    expect(findTicket(gateTickets, "BK-WC26-0074")?.approved).toBe(false);
  });

  it("keeps ticket codes unique", () => {
    expect(new Set(gateTickets.map((t) => t.code)).size).toBe(gateTickets.length);
  });
});

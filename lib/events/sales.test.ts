import { describe, expect, it } from "vitest";
import { salesNote, salesState } from "./sales";

// Event 10:30 to 6 pm IST on 14 Dec 2026, tickets from 1 Dec 9:00 until 2:00 pm on the day.
const event = (status: "upcoming" | "live" | "past" = "upcoming") => ({
  status,
  ticketsOpenAt: "2026-12-01T03:30:00Z",
  ticketsCloseAt: "2026-12-14T08:30:00Z",
});
const at = (iso: string) => Date.parse(iso);

describe("EVT-3 the ticket window decides when tickets sell", () => {
  it("is not open before the opening time", () => {
    expect(salesState(event(), at("2026-12-01T03:29:00Z"))).toBe("not_open");
  });

  it("is open inside the window", () => {
    expect(salesState(event(), at("2026-12-01T03:30:00Z"))).toBe("open");
    expect(salesState(event(), at("2026-12-10T00:00:00Z"))).toBe("open");
  });

  it("is still open after the event has started, up to the closing time", () => {
    // 11:00 IST on the day: the event started at 10:30.
    expect(salesState(event("live"), at("2026-12-14T05:30:00Z"))).toBe("open");
    // 2:00 pm IST: closed.
    expect(salesState(event("live"), at("2026-12-14T08:30:00Z"))).toBe("closed");
  });

  it("is closed once the event is over, whatever the window says", () => {
    expect(salesState(event("past"), at("2026-12-10T00:00:00Z"))).toBe("closed");
  });

  it("has no extra limit without a window", () => {
    expect(salesState({ status: "upcoming" }, at("2026-12-10T00:00:00Z"))).toBe("open");
  });

  it("says in plain words when sales open and until when", () => {
    expect(salesNote(event(), at("2026-11-30T00:00:00Z"))).toBe("Tickets open on 1 Dec · 9:00 AM.");
    expect(salesNote(event(), at("2026-12-10T00:00:00Z"))).toBe(
      "Tickets on sale until 14 Dec · 2:00 PM.",
    );
    expect(salesNote(event("live"), at("2026-12-14T09:00:00Z"))).toBe("Ticket sales are closed.");
  });
});

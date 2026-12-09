import { describe, expect, it } from "vitest";
import {
  formatClock,
  formatDate,
  formatDayMonth,
  formatMonth,
  formatPrice,
  formatTime,
  monthKey,
} from "./format";

describe("SHR-5: prices and dates on public pages", () => {
  it("shows paise as rupees with Indian grouping", () => {
    expect(formatPrice(30000)).toBe("₹300");
    expect(formatPrice(150000)).toBe("₹1,500");
    expect(formatPrice(14230000)).toBe("₹1,42,300");
  });

  it("shows UTC times in IST", () => {
    const start = "2026-12-26T05:30:00Z";
    expect(formatDate(start)).toBe("Sat, 26 Dec 2026");
    expect(formatTime(start)).toBe("11:00 AM");
    expect(formatDayMonth(start)).toBe("26 Dec");
    expect(formatMonth(start)).toBe("Dec 2026");
  });

  it("uses the IST day and month when UTC is still on the day before", () => {
    const late = "2026-12-31T20:00:00Z";
    expect(formatDate(late)).toBe("Fri, 1 Jan 2027");
    expect(monthKey(late)).toBe("2027-01");
  });

  it("shows seconds as a clock", () => {
    expect(formatClock(42)).toBe("0:42");
    expect(formatClock(125)).toBe("2:05");
    expect(formatClock(-3)).toBe("0:00");
  });
});

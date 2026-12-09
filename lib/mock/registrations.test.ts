import { describe, expect, it } from "vitest";
import { describeRegistration, seedRegistrations, ticketCode } from "./registrations";

describe("TIX-1 ticket code", () => {
  it("prints event initials, year and entry number", () => {
    expect(ticketCode(seedRegistrations[0]!)).toBe("BK-WC26-0042");
  });

  it("points every sample registration at a real category and event", () => {
    for (const registration of seedRegistrations) {
      expect(describeRegistration(registration), registration.id).not.toBeNull();
    }
  });
});

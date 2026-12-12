import { describe, expect, it } from "vitest";
import {
  audienceIssues,
  bankFromRow,
  bankIssues,
  bankToRow,
  canDeleteEvent,
  capacityIssue,
  changeFormat,
  emptyBank,
  emptyDraft,
  generateEventCode,
  istToUtc,
  newCategory,
  paymentIssues,
  priceToPaise,
  publishIssues,
  registrationOpen,
} from "./draft";
import { formatOrder, templates } from "./templates";

const ready = () => ({
  ...emptyDraft(),
  title: "Winter Clash",
  poster: "poster.jpg",
  date: "2026-12-26",
  venue: "Koramangala Indoor Stadium",
  venueLat: 12.9352,
  venueLng: 77.6245,
  upiId: "stagenight@okhdfcbank",
  categories: [{ ...newCategory("1v1", "c1"), closesOn: "2026-12-24" }],
});

describe("EVT-1 payment details: UPI ID, bank account or both", () => {
  const bank = {
    accountName: "Stage Night Collective",
    accountNumber: "5020 0012 3456 78",
    ifsc: "hdfc0001234",
    bankName: "",
  };

  it("accepts UPI only, bank only, or both", () => {
    expect(paymentIssues({ upiId: "stagenight@okhdfcbank", bank: emptyBank() })).toEqual([]);
    expect(paymentIssues({ upiId: "", bank })).toEqual([]);
    expect(paymentIssues({ upiId: "a.b@okaxis", bank })).toEqual([]);
  });

  it("needs at least one of the two", () => {
    expect(paymentIssues({ upiId: " ", bank: emptyBank() })).toEqual([
      "Add a payment method: your UPI ID or your bank account.",
    ]);
  });

  it("says what is wrong with a bank account that was started", () => {
    expect(
      paymentIssues({ upiId: "ab@okaxis", bank: { ...emptyBank(), ifsc: "HDFC123" } }),
    ).toEqual([
      "Enter the account holder name.",
      "Enter the account number: 9 to 18 digits.",
      "Enter a valid IFSC code, like HDFC0001234.",
    ]);
    expect(bankIssues({ ...bank, accountNumber: "12345" })).toEqual([
      "Enter the account number: 9 to 18 digits.",
    ]);
  });

  it("tidies spaces and case when saving, and leaves out a blank bank name", () => {
    expect(bankToRow(bank)).toEqual({
      account_name: "Stage Night Collective",
      account_number: "50200012345678",
      ifsc: "HDFC0001234",
    });
    expect(bankToRow({ ...bank, bankName: " HDFC Bank " })).toMatchObject({ bank: "HDFC Bank" });
    expect(bankToRow(emptyBank())).toBeNull();
    expect(bankToRow({ ...bank, ifsc: "x" })).toBeNull();
  });

  it("reads a stored bank account back into the form", () => {
    expect(
      bankFromRow({
        account_name: "A",
        account_number: "50200012345678",
        ifsc: "HDFC0001234",
        bank: "HDFC",
      }),
    ).toEqual({
      accountName: "A",
      accountNumber: "50200012345678",
      ifsc: "HDFC0001234",
      bankName: "HDFC",
    });
    expect(bankFromRow(null)).toEqual(emptyBank());
  });
});

describe("EVT-1 audience tickets", () => {
  it("is off by default and needs nothing while off", () => {
    expect(emptyDraft().audience.on).toBe(false);
    expect(audienceIssues({ on: false, priceRupees: -5, seats: 0 })).toEqual([]);
    expect(publishIssues(ready())).toEqual([]);
  });

  it("checks the price and the places once on", () => {
    expect(audienceIssues({ on: true, priceRupees: 200, seats: 150 })).toEqual([]);
    expect(audienceIssues({ on: true, priceRupees: 0, seats: 50 })).toEqual([]);
    expect(audienceIssues({ on: true, priceRupees: 200, seats: 0 })).toEqual([
      "Allow at least 1 audience place.",
    ]);
    expect(audienceIssues({ on: true, priceRupees: 200, seats: 6000 })).toEqual([
      "Audience places cannot be more than 5000.",
    ]);
    expect(audienceIssues({ on: true, priceRupees: NaN, seats: 10 })).toEqual([
      "Enter a whole number of rupees for the audience ticket.",
    ]);
  });

  it("holds publishing back until the audience details are valid", () => {
    const draft = { ...ready(), audience: { on: true, priceRupees: 200, seats: 0 } };
    expect(publishIssues(draft)).toEqual(["Allow at least 1 audience place."]);
  });
});

describe("EVT-2 format templates", () => {
  it("has a template for every format", () => {
    for (const format of formatOrder) expect(templates[format]).toBeDefined();
  });

  it("pre-fills entry size, rounds, judges, method and criteria", () => {
    expect(newCategory("crew", "x")).toMatchObject({ entrySize: 5, rounds: 3, method: "vote" });
    expect(newCategory("solo_stage", "x").criteria).toHaveLength(5);
    expect(newCategory("solo_stage", "x")).toMatchObject({ method: "score", judges: 3 });
    expect(newCategory("workshop", "x")).toMatchObject({ method: "none", judges: 0 });
  });

  it("does not share the criteria list with the template, so editing one category stays local", () => {
    const a = newCategory("solo_stage", "a");
    a.criteria.push("Extra");
    expect(templates.solo_stage.criteria).toHaveLength(5);
  });

  it("keeps price, limits and a typed name when the format changes", () => {
    const typed = { ...newCategory("1v1", "c"), name: "Open 1v1", priceRupees: 300, capacity: 64 };
    expect(changeFormat(typed, "2v2")).toMatchObject({
      name: "Open 1v1",
      priceRupees: 300,
      capacity: 64,
      entrySize: 2,
    });
    const plain = { ...newCategory("1v1", "c"), priceRupees: 300 };
    expect(changeFormat(plain, "crew").name).toBe("Crew battle");
  });
});

describe("EVT-1 publish needs poster, date, venue, a category and a payment method", () => {
  it("passes a complete draft", () => {
    expect(publishIssues(ready())).toEqual([]);
  });

  it("lists each thing that is missing, in plain words", () => {
    const issues = publishIssues({ ...emptyDraft() });
    expect(issues).toEqual(
      expect.arrayContaining([
        "Add a poster.",
        "Choose the event date.",
        "Add the venue.",
        "Pick the venue on the map.",
        "Add at least one category.",
        "Add a payment method: your UPI ID or your bank account.",
      ]),
    );
  });

  it("EVT-1 asks for the venue pin", () => {
    const draft = { ...ready(), venueLat: null, venueLng: null };
    expect(publishIssues(draft)).toEqual(["Pick the venue on the map."]);
  });

  it("checks the UPI ID has the name@bank shape", () => {
    const draft = ready();
    draft.upiId = "stagenight";
    expect(publishIssues(draft)).toEqual(["Enter a valid UPI ID, like name@bank."]);
  });

  it("asks for a close date and rejects one after the event", () => {
    const draft = ready();
    draft.categories[0]!.closesOn = "";
    expect(publishIssues(draft)[0]).toMatch(/close date/);
    draft.categories[0]!.closesOn = "2026-12-27";
    expect(publishIssues(draft)[0]).toMatch(/closes after the event/);
  });
});

describe("EVT-3 registration closes by date or when full", () => {
  const category = { closesOn: "2026-12-24", capacity: 10 };
  // 24 Dec 2026, 23:00 IST is 17:30 UTC.
  it("is open until the end of the close date in IST", () => {
    expect(registrationOpen(category, 3, new Date("2026-12-24T17:30:00Z"))).toBe(true);
    expect(registrationOpen(category, 3, new Date("2026-12-24T18:31:00Z"))).toBe(false);
  });

  it("closes when the seats are gone", () => {
    expect(registrationOpen(category, 10, new Date("2026-12-01T00:00:00Z"))).toBe(false);
  });
});

describe("EVT-5 delete or cancel", () => {
  it("allows delete only before the first registration", () => {
    expect(canDeleteEvent(0)).toBe(true);
    expect(canDeleteEvent(1)).toBe(false);
  });
});

describe("EVT-4 event code", () => {
  it("is 6 digits and never one already taken", () => {
    const code = generateEventCode(new Set(), () => 0);
    expect(code).toBe("100000");
    expect(
      generateEventCode(
        new Set(["100000"]),
        (() => {
          let n = 0;
          return () => (n++ === 0 ? 0 : 0.5);
        })(),
      ),
    ).toMatch(/^\d{6}$/);
  });

  it("gives up with a clear error when no code is free", () => {
    expect(() => generateEventCode(new Set(["100000"]), () => 0)).toThrow(/free event code/);
  });
});

describe("dates and money", () => {
  it("converts IST to UTC", () => {
    expect(istToUtc("2026-12-26", "11:00")).toBe("2026-12-26T05:30:00.000Z");
  });

  it("stores money as whole paise", () => {
    expect(priceToPaise(300)).toBe(30000);
    expect(priceToPaise(499.99)).toBe(49999);
  });
});

describe("EVT-3 changing seats after people have registered", () => {
  it("allows more seats, and the same, but not fewer than registered", () => {
    expect(capacityIssue(64, 52)).toBeNull();
    expect(capacityIssue(52, 52)).toBeNull();
    expect(capacityIssue(40, 52)).toMatch(/52 people/);
    expect(capacityIssue(0, 0)).toMatch(/whole number/);
  });
});

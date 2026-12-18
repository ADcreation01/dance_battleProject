import { describe, expect, it } from "vitest";
import {
  audienceIssues,
  bankFromRow,
  bankIssues,
  bankToRow,
  canDeleteEvent,
  capacityIssue,
  changeFormat,
  customCategory,
  emptyBank,
  emptyDraft,
  generateEventCode,
  istLocalToUtc,
  istToUtc,
  newCategory,
  paymentIssues,
  priceToPaise,
  publishIssues,
  registrationOpen,
  scheduleIssues,
  startLocal,
} from "./draft";
import { formatOrder, templates } from "./templates";

const ready = () => ({
  ...emptyDraft(),
  title: "Winter Clash",
  poster: "poster.jpg",
  date: "2026-12-26",
  endsAt: "2026-12-26T20:00",
  salesOpenAt: "2026-12-10T09:00",
  salesCloseAt: "2026-12-26T14:00",
  venue: "Koramangala Indoor Stadium",
  venueLat: 12.9352,
  venueLng: 77.6245,
  upiId: "stagenight@okhdfcbank",
  categories: [newCategory("1v1", "c1", "Breaking")],
});

describe("EVT-2 categories under a dance style", () => {
  it("names a new category after its style and format", () => {
    expect(newCategory("1v1", "a", "Breaking")).toMatchObject({
      name: "Breaking 1v1",
      style: "Breaking",
    });
    expect(newCategory("crew", "a").name).toBe("Crew battle");
  });

  it("makes a custom category that runs like its base format with its own team size", () => {
    const c = customCategory(
      { name: " Under 16 showdown ", style: "Popping", format: "crew", entrySize: 3 },
      "x",
    );
    expect(c).toMatchObject({
      name: "Under 16 showdown",
      style: "Popping",
      format: "crew",
      entrySize: 3,
      method: "vote",
    });
  });

  it("keeps a typed name when the format changes, but renames a default one", () => {
    const plain = newCategory("1v1", "a", "Breaking");
    expect(changeFormat(plain, "2v2").name).toBe("Breaking 2v2");
    const typed = { ...plain, name: "Open floor" };
    expect(changeFormat(typed, "2v2").name).toBe("Open floor");
    expect(changeFormat(typed, "2v2").style).toBe("Breaking");
  });

  it("will not publish while a category has no style", () => {
    const draft = { ...ready(), categories: [newCategory("1v1", "c1")] };
    expect(publishIssues(draft)).toEqual(["Give every category a dance style."]);
  });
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
        "Set when the event ends.",
        "Set when tickets open.",
        "Set when tickets close.",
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

  it("EVT-3 asks for when the event ends and when tickets open and close", () => {
    expect(publishIssues({ ...ready(), endsAt: "" })).toEqual(["Set when the event ends."]);
    expect(publishIssues({ ...ready(), salesOpenAt: "" })).toEqual(["Set when tickets open."]);
    expect(publishIssues({ ...ready(), salesCloseAt: "" })).toEqual(["Set when tickets close."]);
  });

  it("EVT-3 tickets can close after the event starts (10:30 start, 2:00 pm close)", () => {
    const draft = { ...ready(), time: "10:30", endsAt: "2026-12-26T18:00" };
    expect(publishIssues({ ...draft, salesCloseAt: "2026-12-26T14:00" })).toEqual([]);
  });

  it("EVT-3 checks the order of the four times", () => {
    expect(
      publishIssues({ ...ready(), endsAt: "2026-12-26T11:00", salesCloseAt: "2026-12-26T10:00" }),
    ).toEqual(["The event must end after it starts."]);
    expect(publishIssues({ ...ready(), salesCloseAt: "2026-12-09T09:00" })).toEqual([
      "Tickets must close after they open.",
    ]);
    expect(publishIssues({ ...ready(), salesCloseAt: "2026-12-26T21:00" })).toEqual([
      "Tickets must close before the event ends.",
    ]);
  });
});

describe("EVT-3 schedule helpers", () => {
  it("compares only what is filled in", () => {
    expect(scheduleIssues(emptyDraft())).toEqual({});
  });

  it("turns a date-and-time field value into UTC (IST is UTC+5:30)", () => {
    expect(istLocalToUtc("2026-12-26T14:00")).toBe("2026-12-26T08:30:00.000Z");
    expect(startLocal({ date: "2026-12-26", time: "10:30" })).toBe("2026-12-26T10:30");
    expect(startLocal({ date: "", time: "10:30" })).toBe("");
  });
});

describe("EVT-3 tickets sell inside the window, or until full", () => {
  const category = { capacity: 10 };
  // The window is 10:00 to 14:00 IST on 26 Dec 2026: 04:30 to 08:30 UTC.
  const window = { opensAt: "2026-12-26T04:30:00Z", closesAt: "2026-12-26T08:30:00Z" };
  it("is closed before it opens, open inside, closed from the closing time", () => {
    expect(registrationOpen(category, 3, window, new Date("2026-12-26T04:29:00Z"))).toBe(false);
    expect(registrationOpen(category, 3, window, new Date("2026-12-26T04:30:00Z"))).toBe(true);
    expect(registrationOpen(category, 3, window, new Date("2026-12-26T08:29:00Z"))).toBe(true);
    expect(registrationOpen(category, 3, window, new Date("2026-12-26T08:30:00Z"))).toBe(false);
  });

  it("closes when the seats are gone", () => {
    expect(registrationOpen(category, 10, window, new Date("2026-12-26T05:00:00Z"))).toBe(false);
  });

  it("has no extra limit when the window is empty", () => {
    expect(registrationOpen(category, 3, {}, new Date("2026-12-26T05:00:00Z"))).toBe(true);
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

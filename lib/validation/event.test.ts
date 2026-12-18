import { describe, expect, it } from "vitest";
import { emptyDraft, newCategory, type EventDraft } from "@/lib/events/draft";
import { newJudge } from "@/lib/events/judge-profile";
import { checkStep, judgeFieldErrors } from "./event";

const draft = (over: Partial<EventDraft> = {}): EventDraft => ({
  ...emptyDraft(),
  title: "Winter Clash",
  date: "2026-12-26",
  endsAt: "2026-12-26T20:00",
  salesOpenAt: "2026-12-10T09:00",
  salesCloseAt: "2026-12-26T14:00",
  venue: "Koramangala Indoor Stadium",
  venueLat: 12.9352,
  venueLng: 77.6245,
  city: "Bengaluru",
  ...over,
});

describe("EVT-1 step 1: details", () => {
  it("passes complete details", () => {
    expect(checkStep(1, draft())).toEqual({});
  });

  it("says what to fix, per field", () => {
    const errors = checkStep(1, draft({ title: "ab", date: "", venue: " ", city: "" }));
    expect(Object.keys(errors).sort()).toEqual(["city", "date", "title", "venue"]);
    expect(errors.date).toBe("Choose the event date.");
  });

  it("EVT-3 needs the end and both ticket times", () => {
    const errors = checkStep(1, draft({ endsAt: "", salesOpenAt: "", salesCloseAt: "" }));
    expect(errors.endsAt).toBe("Choose when the event ends.");
    expect(errors.salesOpenAt).toBe("Choose when tickets open.");
    expect(errors.salesCloseAt).toBe("Choose when tickets close.");
  });

  it("EVT-3 lets tickets close after the event has started, not after it ends", () => {
    const started = draft({ time: "10:30", salesCloseAt: "2026-12-26T14:00" });
    expect(checkStep(1, started)).toEqual({});
    expect(checkStep(1, draft({ salesCloseAt: "2026-12-26T21:00" })).salesCloseAt).toBe(
      "Tickets must close before the event ends.",
    );
    expect(checkStep(1, draft({ salesCloseAt: "2026-12-09T09:00" })).salesCloseAt).toBe(
      "Tickets must close after they open.",
    );
    expect(checkStep(1, draft({ endsAt: "2026-12-26T09:00", time: "11:00" })).endsAt).toBe(
      "The event must end after it starts.",
    );
  });

  it("EVT-1 needs the venue pin, whatever the venue name says", () => {
    const errors = checkStep(1, draft({ venueLat: null, venueLng: null }));
    expect(Object.keys(errors)).toEqual(["venuePin"]);
  });
});

describe("EVT-2 step 3: judging note", () => {
  it("accepts a note up to 500 characters and flags a longer one", () => {
    const c = newCategory("1v1", "c1");
    const base = { ...draft(), categories: [c] };
    expect(checkStep(3, { ...base, categories: [{ ...c, judgingNote: "x".repeat(500) }] })).toEqual(
      {},
    );
    expect(
      checkStep(3, { ...base, categories: [{ ...c, judgingNote: "x".repeat(501) }] }),
    ).toHaveProperty("c1.judgingNote");
  });
});

describe("EVT-2 step 3: winner prizes", () => {
  it("flags a prize that is too long", () => {
    const c = newCategory("1v1", "c1");
    const base = { ...draft(), categories: [c] };
    expect(
      checkStep(3, { ...base, categories: [{ ...c, prizes: ["x".repeat(60), "", ""] }] }),
    ).toEqual({});
    expect(
      checkStep(3, { ...base, categories: [{ ...c, prizes: ["", "x".repeat(61), ""] }] }),
    ).toHaveProperty("c1.prizes");
  });
});

describe("EVT-1 step 4: judge details", () => {
  it("flags the field that is wrong, per judge", () => {
    const ok = { ...newJudge("j1"), name: "Mira Kapoor" };
    const bad = { ...newJudge("j2"), name: "M" };
    const errors = checkStep(4, { ...draft(), judges: [ok, bad] });
    expect(errors).toHaveProperty("judge.j2.name");
    expect(Object.keys(errors).some((k) => k.startsWith("judge.j1."))).toBe(false);
    expect(judgeFieldErrors(errors, "j2")).toHaveProperty("name");
    expect(judgeFieldErrors(errors, "j1")).toEqual({});
  });
});

describe("EVT-3 step 2: categories, prices and limits", () => {
  it("EVT-1 flags audience places that are not a whole number of seats", () => {
    const d = { ...draft(), categories: [newCategory("1v1", "c1")] };
    expect(
      checkStep(2, { ...d, audience: { on: true, priceRupees: 100, seats: 0 } }),
    ).toHaveProperty("audience");
    expect(
      checkStep(2, { ...d, audience: { on: false, priceRupees: 100, seats: 0 } }),
    ).not.toHaveProperty("audience");
  });

  const good = {
    ...newCategory("1v1", "c1", "Breaking"),
    priceRupees: 300,
    capacity: 64,
  };

  it("needs at least one category", () => {
    expect(checkStep(2, draft()).categories).toBeDefined();
  });

  it("EVT-2 needs a dance style on every category, 2 to 40 letters", () => {
    expect(checkStep(2, draft({ categories: [{ ...good, style: "" }] }))["c1.style"]).toBe(
      "Name the dance style, at least 2 letters.",
    );
    expect(
      checkStep(2, draft({ categories: [{ ...good, style: "x".repeat(41) }] }))["c1.style"],
    ).toBe("Keep the style under 40 letters.");
    expect(checkStep(2, draft({ categories: [{ ...good, style: "Waacking" }] }))).toEqual({});
  });

  it("passes a good category, and a free one", () => {
    expect(checkStep(2, draft({ categories: [good] }))).toEqual({});
    expect(checkStep(2, draft({ categories: [{ ...good, priceRupees: 0 }] }))).toEqual({});
  });

  it("rejects a price that is negative, has paise or is not a number", () => {
    expect(
      checkStep(2, draft({ categories: [{ ...good, priceRupees: -1 }] }))["c1.priceRupees"],
    ).toBeDefined();
    expect(
      checkStep(2, draft({ categories: [{ ...good, priceRupees: 99.5 }] }))["c1.priceRupees"],
    ).toBeDefined();
    expect(
      checkStep(2, draft({ categories: [{ ...good, priceRupees: NaN }] }))["c1.priceRupees"],
    ).toBeDefined();
  });

  it("needs seats and ages in order", () => {
    expect(
      checkStep(2, draft({ categories: [{ ...good, capacity: 0 }] }))["c1.capacity"],
    ).toBeDefined();
    expect(
      checkStep(2, draft({ categories: [{ ...good, ageMin: 18, ageMax: 12 }] }))["c1.ageMax"],
    ).toBeDefined();
  });
});

describe("EVT-2 step 3: format fields stay editable but sensible", () => {
  it("rejects a negative or fractional number", () => {
    const c = { ...newCategory("crew", "c1"), rounds: -1, entrySize: 2.5 };
    const errors = checkStep(3, draft({ categories: [c] }));
    expect(errors["c1.rounds"]).toBeDefined();
    expect(errors["c1.entrySize"]).toBeDefined();
  });
});

describe("EVT-4 step 4: judge invites", () => {
  it("accepts good emails and points at the bad one", () => {
    expect(checkStep(4, draft({ judgeEmails: ["a@example.com"] }))).toEqual({});
    expect(
      checkStep(4, draft({ judgeEmails: ["a@example.com", "nope"] }))["email.1"],
    ).toBeDefined();
  });
});

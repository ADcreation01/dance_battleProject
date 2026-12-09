import { describe, expect, it } from "vitest";
import { summarize, toRegistrationLines } from "./overview-rows";

describe("PAY-3 overview figures", () => {
  const categories = [
    { id: "a", name: "1v1", capacity: 32 },
    { id: "b", name: "Solo", capacity: 10 },
  ];

  it("PAY-3 counts seats, approvals, the queue, money and the door per category", () => {
    const figures = summarize(
      categories,
      [
        { category_id: "a", status: "approved" },
        { category_id: "a", status: "approved" },
        { category_id: "a", status: "pending_review" },
        { category_id: "a", status: "pending_payment" },
        { category_id: "a", status: "cancelled" },
        { category_id: "b", status: "no_show" },
      ],
      [
        { category_id: "a", status: "approved", amount_paise: 30000 },
        { category_id: "a", status: "approved", amount_paise: 30000 },
        { category_id: "a", status: "rejected", amount_paise: 30000 },
        { category_id: "a", status: "submitted", amount_paise: 30000 },
      ],
      [
        { category_id: "a", checked_in: true },
        { category_id: "a", checked_in: false },
      ],
    );
    expect(figures.rows[0]).toMatchObject({
      registered: 4,
      approved: 2,
      pending: 1,
      rejected: 1,
      approvedPaise: 60000,
      checkedIn: 1,
      tickets: 2,
    });
    expect(figures.rows[1]).toMatchObject({ registered: 1, approved: 1 });
    expect(figures).toMatchObject({
      registered: 5,
      approved: 3,
      approvedPaise: 60000,
      checkedIn: { checkedIn: 1, total: 2 },
    });
  });

  it("PAY-3 gives zeros for an event with nothing yet", () => {
    expect(summarize(categories, [], [], []).registered).toBe(0);
    expect(summarize([], [], [], []).rows).toEqual([]);
  });
});

describe("PAY-3 registration lines", () => {
  const entries = [
    {
      id: "e2",
      entry_no: 12,
      category_id: "a",
      status: "pending_review",
      user_id: "u1",
      crew_id: null,
    },
    { id: "e1", entry_no: 3, category_id: "a", status: "approved", user_id: null, crew_id: "c1" },
    { id: "e3", entry_no: 20, category_id: "b", status: "weird", user_id: "u9", crew_id: null },
  ];

  it("PAY-3 orders by entry number and names people and crews", () => {
    const lines = toRegistrationLines(
      entries,
      { a: "1v1", b: "Solo" },
      { people: { u1: "Raze" }, crews: { c1: "Rhythm Republic" } },
      [
        { entry_id: "e2", utr: "111111111111", created_at: "2026-12-01T10:00:00Z" },
        { entry_id: "e2", utr: "222222222222", created_at: "2026-12-02T10:00:00Z" },
      ],
      new Set(["e1"]),
    );
    expect(lines.map((l) => l.no)).toEqual(["0003", "0012", "0020"]);
    expect(lines[0]).toMatchObject({ name: "Rhythm Republic", checkedIn: true, utr: null });
    expect(lines[1]).toMatchObject({ name: "Raze", utr: "222222222222", status: "pending_review" });
    expect(lines[2]).toMatchObject({
      name: "Dancer",
      status: "pending_payment",
      categoryName: "Solo",
    });
  });
});

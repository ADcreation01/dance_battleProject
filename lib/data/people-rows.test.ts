import { describe, expect, it } from "vitest";
import {
  bracketPlaces,
  resultStats,
  socialLinks,
  toResultLines,
  type BattleRow,
} from "./people-rows";

const battle = (
  slot: number,
  a: string | null,
  b: string | null,
  winner: string | null,
): BattleRow => ({
  id: `b${slot}`,
  stage_id: "s1",
  slot,
  entry_a: a,
  entry_b: b,
  winner,
  status: winner ? "decided" : "pending",
});

describe("PRO-1 bracket places", () => {
  it("gives 1st to the champion, 2nd to the finalist and Top N to the rest", () => {
    const places = bracketPlaces(8, [
      battle(0, "e1", "e8", "e1"),
      battle(1, "e4", "e5", "e4"),
      battle(2, "e2", "e7", "e2"),
      battle(3, "e3", "e6", "e6"),
      battle(4, "e1", "e4", "e1"),
      battle(5, "e2", "e6", "e2"),
      battle(6, "e1", "e2", "e1"),
    ]);
    expect(places.get("e1")).toBe("1st");
    expect(places.get("e2")).toBe("2nd");
    expect(places.get("e4")).toBe("Top 4");
    expect(places.get("e6")).toBe("Top 4");
    expect(places.get("e8")).toBe("Top 8");
    expect(places.get("e3")).toBe("Top 8");
  });

  it("gives nothing to an entry that is still in the bracket", () => {
    const places = bracketPlaces(4, [
      battle(0, "e1", "e4", "e1"),
      battle(1, "e2", "e3", null),
      battle(2, "e1", null, null),
    ]);
    expect(places.get("e4")).toBe("Top 4");
    expect(places.has("e1")).toBe(false);
  });
});

describe("PRO-1 profile results", () => {
  const base = {
    stages: [{ id: "s1", category_id: "c1", kind: "bracket", size: 4 }],
    categories: [
      { id: "c1", name: "1v1 Breaking", event_id: "ev1" },
      { id: "c2", name: "Solo Stage", event_id: "ev1" },
      { id: "c3", name: "Cypher", event_id: "ev2" },
    ],
    events: [
      {
        id: "ev1",
        title: "Winter Clash",
        slug: "winter-clash",
        starts_at: "2026-12-26T10:00:00Z",
        status: "done",
      },
      {
        id: "ev2",
        title: "Upcoming Jam",
        slug: "upcoming-jam",
        starts_at: "2027-01-10T10:00:00Z",
        status: "published",
      },
    ],
    battles: [
      battle(0, "e1", "e2", "e1"),
      battle(1, "e3", "e4", "e3"),
      battle(2, "e1", "e3", "e1"),
    ],
  };

  it("lists a champion's result under the finished event", () => {
    const lines = toResultLines({
      ...base,
      entryIds: new Set(["e1"]),
      scored: new Map(),
      entryCategory: new Map(),
    });
    expect(lines).toEqual([
      {
        place: "1st",
        event: "Winter Clash",
        slug: "winter-clash",
        note: "1v1 Breaking · Dec 2026",
      },
    ]);
  });

  it("adds published scored placements and ignores events that are not finished", () => {
    const lines = toResultLines({
      ...base,
      entryIds: new Set(["e1", "s9", "x1"]),
      scored: new Map([
        ["s9", 3],
        ["x1", 1],
      ]),
      entryCategory: new Map([
        ["s9", "c2"],
        ["x1", "c3"],
      ]),
    });
    expect(lines.map((l) => `${l.place} ${l.note}`)).toEqual([
      "1st 1v1 Breaking · Dec 2026",
      "3rd Solo Stage · Dec 2026",
    ]);
  });

  it("counts titles, top fours and events", () => {
    expect(
      resultStats([
        { place: "1st", event: "A", slug: "a", note: "" },
        { place: "Top 4", event: "A", slug: "a", note: "" },
        { place: "Top 8", event: "B", slug: "b", note: "" },
      ]),
    ).toEqual([
      { value: "1", label: "Titles" },
      { value: "2", label: "Top 4" },
      { value: "2", label: "Events" },
    ]);
  });
});

describe("PRO-1 social links", () => {
  it("builds links from handles and keeps only https links", () => {
    expect(
      socialLinks({
        instagram: "@raze.bboy",
        youtube: "https://www.youtube.com/@raze",
        website: "http://insecure.example",
      }),
    ).toEqual([
      { label: "Instagram", href: "https://www.instagram.com/raze.bboy" },
      { label: "YouTube", href: "https://www.youtube.com/@raze" },
    ]);
  });

  it("drops anything that is not a handle or an https link", () => {
    expect(socialLinks({ instagram: "javascript:alert(1)", youtube: "a b c" })).toEqual([]);
    expect(socialLinks(null)).toEqual([]);
    expect(socialLinks("text")).toEqual([]);
  });
});

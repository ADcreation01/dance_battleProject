import { describe, expect, it } from "vitest";
import { shortName, toCatalogue } from "./catalogue";

const now = Date.parse("2026-12-09T00:00:00Z");
const event = (over = {}) => ({
  id: "e1",
  organizer_id: "o1",
  title: "Winter Clash 2026",
  slug: "winter-clash-2026",
  venue: "Hall",
  city: "Bengaluru",
  starts_at: "2026-12-26T05:30:00Z",
  ends_at: "2026-12-26T15:30:00Z",
  status: "published",
  ...over,
});
const category = (over = {}) => ({
  id: "c1",
  event_id: "e1",
  name: "1v1 Breaking",
  format: "1v1",
  entry_size: 1,
  price_paise: 30000,
  capacity: 64,
  closes_at: "2026-12-25T12:00:00Z",
  ...over,
});
const build = (
  events = [event()],
  categories = [category()],
  taken = {},
  judges: Parameters<typeof toCatalogue>[0]["judges"] = [],
) =>
  toCatalogue({
    events,
    categories,
    organizers: [{ id: "o1", name: "Stage Night" }],
    taken,
    judges,
    now,
  });

describe("EVT-3 events and categories from the database", () => {
  it("shows a published event as upcoming, with the organizer and its categories", () => {
    const { events, categories } = build();
    expect(events[0]).toMatchObject({
      id: "e1",
      name: "Winter Clash 2026",
      shortName: "Winter Clash",
      status: "upcoming",
      organizer: { name: "Stage Night", verified: true },
    });
    expect(categories[0]).toMatchObject({ id: "c1", eventId: "e1", pricePaise: 30000 });
  });

  it("EVT-2 carries each category's dance style, and lists the event's styles once, in order", () => {
    const { events, categories } = build(
      [event()],
      [
        category({ id: "a", style: "Breaking" }),
        category({ id: "b", style: "Popping" }),
        category({ id: "c", style: "breaking" }),
        category({ id: "d", style: null }),
      ],
    );
    expect(categories.map((c) => c.style)).toEqual(["Breaking", "Popping", "breaking", undefined]);
    expect(events[0]!.styles).toEqual(["Breaking", "Popping"]);
  });

  it("maps live and done, and treats a published event that already ended as past", () => {
    const { events } = build([
      event({ id: "a", status: "live" }),
      event({ id: "b", status: "done" }),
      event({ id: "c", ends_at: "2026-11-01T00:00:00Z", starts_at: "2026-11-01T00:00:00Z" }),
    ]);
    expect(events.map((e) => e.status)).toEqual(["live", "past", "past"]);
  });

  it("LIVE-1 shows a published event as live from its start time until its end time", () => {
    const at = (iso: string) =>
      toCatalogue({
        events: [event()],
        categories: [],
        organizers: [],
        taken: {},
        now: Date.parse(iso),
      }).events[0]!.status;
    expect(at("2026-12-26T05:29:59Z")).toBe("upcoming");
    expect(at("2026-12-26T05:30:00Z")).toBe("live");
    expect(at("2026-12-26T15:30:00Z")).toBe("live");
    expect(at("2026-12-26T15:30:01Z")).toBe("past");
  });

  it("EVT-3 an event with no end time is treated as lasting six hours", () => {
    const at = (iso: string) =>
      toCatalogue({
        events: [event({ ends_at: null })],
        categories: [],
        organizers: [],
        taken: {},
        now: Date.parse(iso),
      }).events[0]!.status;
    expect(at("2026-12-26T10:00:00Z")).toBe("live");
    expect(at("2026-12-26T11:31:00Z")).toBe("past");
  });

  it("EVT-3 carries the ticket window, and a category closes no later than the window", () => {
    const window = {
      tickets_open_at: "2026-12-10T03:30:00Z",
      tickets_close_at: "2026-12-26T08:30:00Z",
    };
    const { events, categories } = toCatalogue({
      events: [event(window)],
      categories: [
        category({ id: "late", closes_at: "2026-12-26T15:00:00Z" }),
        category({ id: "early", closes_at: "2026-12-20T00:00:00Z" }),
      ],
      organizers: [],
      taken: {},
      now,
    });
    expect(events[0]).toMatchObject({
      ticketsOpenAt: window.tickets_open_at,
      ticketsCloseAt: window.tickets_close_at,
    });
    expect(categories.find((c) => c.id === "late")!.closesAt).toBe(window.tickets_close_at);
    expect(categories.find((c) => c.id === "early")!.closesAt).toBe("2026-12-20T00:00:00Z");
  });

  it("EVT-3 an event without a window has none, so older events keep working", () => {
    const { events } = build([event()]);
    expect(events[0]).not.toHaveProperty("ticketsOpenAt");
    expect(events[0]).not.toHaveProperty("ticketsCloseAt");
  });

  it("leaves out drafts and cancelled events, and the categories of events it left out", () => {
    const { events, categories } = build(
      [event({ id: "d", status: "draft" }), event({ id: "x", status: "cancelled" }), event()],
      [category({ id: "c9", event_id: "d" }), category()],
    );
    expect(events.map((e) => e.id)).toEqual(["e1"]);
    expect(categories.map((c) => c.id)).toEqual(["c1"]);
  });

  it("counts held seats and never goes below zero", () => {
    expect(build(undefined, undefined, { c1: 10 }).categories[0]!.seatsLeft).toBe(54);
    expect(build(undefined, undefined, { c1: 90 }).categories[0]!.seatsLeft).toBe(0);
  });

  it("marks a team category with its size", () => {
    const c = build(undefined, [category({ format: "crew", entry_size: 5 })]).categories[0]!;
    expect(c).toMatchObject({ perCrew: true, teamSize: 5 });
  });

  it("drops only a trailing year from the short name", () => {
    expect(shortName("Cypher City Vol.3")).toBe("Cypher City Vol.3");
    expect(shortName("Winter Clash 2026")).toBe("Winter Clash");
  });
});

describe("PUB-1 lists", () => {
  it("orders upcoming soonest first and past newest first", async () => {
    const { eventsByStatus } = await import("./catalogue");
    const { events } = build([
      event({ id: "b", starts_at: "2026-12-30T00:00:00Z", ends_at: "2026-12-30T10:00:00Z" }),
      event({ id: "a", starts_at: "2026-12-26T00:00:00Z", ends_at: "2026-12-26T10:00:00Z" }),
      event({ id: "p1", starts_at: "2026-10-01T00:00:00Z", ends_at: "2026-10-01T10:00:00Z" }),
      event({ id: "p2", starts_at: "2026-11-01T00:00:00Z", ends_at: "2026-11-01T10:00:00Z" }),
    ]);
    expect(eventsByStatus(events, "upcoming").map((e) => e.id)).toEqual(["a", "b"]);
    expect(eventsByStatus(events, "past").map((e) => e.id)).toEqual(["p2", "p1"]);
  });

  it('EVT-1 leaves the audience ticket out of the "from" price and filters', async () => {
    const { lowestPrice } = await import("./catalogue");
    const { categories } = build(undefined, [
      category(),
      category({ id: "c2", format: "audience", price_paise: 0, capacity: 100 }),
    ]);
    expect(categories[1]).toMatchObject({
      format: "audience",
      about: expect.stringContaining("watch"),
    });
    expect(lowestPrice(categories, "e1")).toBe(30000);
  });

  it("EVT-1 puts the judges an organizer listed on their event, in order", async () => {
    const { socialsFromRow } = await import("./catalogue");
    expect(socialsFromRow({ instagram: "mira.k", youtube: "", x: 5, bogus: "z" })).toEqual({
      instagram: "mira.k",
    });
    expect(socialsFromRow(null)).toEqual({});
    const { events } = build(undefined, undefined, undefined, [
      {
        event_id: "e1",
        name: "Mira Kapoor",
        role_title: "Head judge",
        achievement: "National champion",
        about: "",
        image_url: "https://img.test/m.jpg",
        socials: { instagram: "mira.k" },
      },
      {
        event_id: "other",
        name: "Not Here",
        role_title: "Judge",
        achievement: "",
        about: "",
        image_url: null,
        socials: {},
      },
    ]);
    expect(events[0]!.judges).toEqual([
      {
        name: "Mira Kapoor",
        specialty: "Head judge",
        achievement: "National champion",
        imageUrl: "https://img.test/m.jpg",
        socials: { instagram: "mira.k" },
      },
    ]);
  });

  it("EVT-2 reads the public judging details of a category", async () => {
    const { judgingFromRow } = await import("./catalogue");
    expect(
      judgingFromRow({
        method: "score",
        rounds: 1,
        judges: 3,
        criteria: [{ name: "Technique", weight: 1, max: 10 }, { nope: 1 }],
        description: "Bring music",
        prizes: ["₹5,000", 7, "Trophy"],
      }),
    ).toEqual({
      method: "score",
      rounds: 1,
      judges: 3,
      criteria: ["Technique"],
      note: "Bring music",
      prizes: ["₹5,000", "Trophy"],
    });
    // No settings saved: the format's own template applies.
    expect(judgingFromRow({}, "solo_stage")).toMatchObject({ method: "score", judges: 3 });
    expect(judgingFromRow(null, "1v1")).toMatchObject({ method: "vote", rounds: 2, note: "" });
  });

  it("finds the lowest price of an event, or null with no categories", async () => {
    const { lowestPrice } = await import("./catalogue");
    const { categories } = build(undefined, [
      category(),
      category({ id: "c2", price_paise: 20000 }),
    ]);
    expect(lowestPrice(categories, "e1")).toBe(20000);
    expect(lowestPrice(categories, "nope")).toBeNull();
  });
});

describe("PUB-1 the public list when the judges cannot be read", () => {
  type Reply = { data: unknown[] | null; error: { message: string } | null };
  // A stand-in for the database client: each table answers with the reply given for it.
  const fakeDb = (replies: Record<string, Reply>) =>
    ({
      from: (table: string) => {
        const reply = replies[table] ?? { data: [], error: null };
        const chain: Record<string, unknown> = {
          select: () => chain,
          order: () => chain,
          eq: () => chain,
          then: (resolve: (r: Reply) => unknown) => resolve(reply),
        };
        return chain;
      },
      // The seat counts come from a function, answered like a table here.
      rpc: (name: string) => Promise.resolve(replies[name] ?? { data: [], error: null }),
    }) as never;
  const ok = (data: unknown[]): Reply => ({ data, error: null });
  const broken: Reply = {
    data: null,
    error: { message: 'relation "event_judges" does not exist' },
  };

  it("still lists the events and categories when the judges table is missing", async () => {
    const { fetchCatalogue } = await import("./catalogue");
    const result = await fetchCatalogue(
      fakeDb({
        events: ok([event()]),
        categories: ok([category()]),
        public_organizers: ok([{ id: "o1", name: "Stage Night" }]),
        category_seats_taken: ok([]),
        event_judges: broken,
      }),
    );
    expect(result?.events.map((e) => e.id)).toEqual(["e1"]);
    expect(result?.events[0]!.judges).toEqual([]);
    expect(result?.categories).toHaveLength(1);
  });

  it("still fails as a whole when the events themselves cannot be read", async () => {
    const { fetchCatalogue } = await import("./catalogue");
    expect(
      await fetchCatalogue(
        fakeDb({
          events: broken,
          categories: ok([]),
          public_organizers: ok([]),
          category_seats_taken: ok([]),
        }),
      ),
    ).toBeNull();
  });
});

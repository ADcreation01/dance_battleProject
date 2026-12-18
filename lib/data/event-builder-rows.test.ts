import { describe, expect, it } from "vitest";
import { customCategory, emptyDraft, newCategory } from "@/lib/events/draft";
import { newJudge } from "@/lib/events/judge-profile";
import {
  categoryRow,
  closesAtOf,
  draftFromRows,
  audienceRow,
  judgeRow,
  judgesFromRows,
  eventFields,
  eventSlug,
  holdsSeat,
  istClock,
  istDay,
  judgingOf,
} from "./event-builder-rows";

describe("EVT-1 draft rows", () => {
  const category = {
    ...newCategory("solo_stage", "c1"),
    priceRupees: 250,
    capacity: 20,
  };
  const closesAt = "2026-12-26T08:30:00.000Z";

  it("EVT-1 turns the date and time into UTC and trims text", () => {
    const fields = eventFields({
      ...emptyDraft(),
      title: "  Winter Clash ",
      date: "2026-12-26",
      time: "11:00",
    });
    expect(fields.title).toBe("Winter Clash");
    expect(fields.starts_at).toBe("2026-12-26T05:30:00.000Z");
    expect(fields.venue).toBeNull();
    expect(fields.venue_lat).toBeNull();
  });

  it("EVT-3 saves the event end and the ticket window, each with a time", () => {
    const fields = eventFields({
      ...emptyDraft(),
      date: "2026-12-26",
      time: "10:30",
      endsAt: "2026-12-26T20:00",
      salesOpenAt: "2026-12-17T09:00",
      salesCloseAt: "2026-12-26T14:00",
    });
    expect(fields).toMatchObject({
      starts_at: "2026-12-26T05:00:00.000Z",
      ends_at: "2026-12-26T14:30:00.000Z",
      tickets_open_at: "2026-12-17T03:30:00.000Z",
      tickets_close_at: "2026-12-26T08:30:00.000Z",
    });
    expect(eventFields(emptyDraft())).toMatchObject({
      ends_at: null,
      tickets_open_at: null,
      tickets_close_at: null,
    });
  });

  it("EVT-3 categories close with the ticket window; a draft without one gets a far date", () => {
    expect(closesAtOf({ salesCloseAt: "2026-12-26T14:00", endsAt: "2026-12-26T20:00" })).toBe(
      "2026-12-26T08:30:00.000Z",
    );
    expect(closesAtOf({ salesCloseAt: "", endsAt: "" })).toBe("2099-12-31T18:29:00.000Z");
  });

  it("EVT-3 reads the schedule back as IST date-and-time values", () => {
    const draft = draftFromRows(
      {
        id: "e1",
        title: "T",
        poster_url: null,
        venue: null,
        venue_lat: null,
        venue_lng: null,
        city: null,
        about: null,
        starts_at: "2026-12-26T05:00:00.000Z",
        ends_at: "2026-12-26T14:30:00.000Z",
        tickets_open_at: "2026-12-17T03:30:00.000Z",
        tickets_close_at: "2026-12-26T08:30:00.000Z",
      },
      [],
      [],
      "",
    );
    expect(draft).toMatchObject({
      date: "2026-12-26",
      time: "10:30",
      endsAt: "2026-12-26T20:00",
      salesOpenAt: "2026-12-17T09:00",
      salesCloseAt: "2026-12-26T14:00",
    });
  });

  it("EVT-1 saves the venue pin", () => {
    const fields = eventFields({ ...emptyDraft(), venueLat: 12.9352, venueLng: 77.6245 });
    expect(fields).toMatchObject({ venue_lat: 12.9352, venue_lng: 77.6245 });
  });

  it("EVT-2 saves the organizer's judging note and reads it back", () => {
    const withNote = {
      ...category,
      judgingNote: "  Bring your own music.  ",
      prizes: ["₹10,000", " Trophy ", ""],
    };
    const row = categoryRow(withNote, "e1", closesAt, 0);
    expect(row.judging).toMatchObject({
      description: "Bring your own music.",
      prizes: ["₹10,000", "Trophy", ""],
    });
    expect(categoryRow(category, "e1", closesAt, 0).judging).not.toHaveProperty("description");
    const back = draftFromRows(
      {
        id: "e1",
        title: "T",
        poster_url: null,
        venue: null,
        venue_lat: null,
        venue_lng: null,
        city: null,
        about: null,
        starts_at: null,
      },
      [{ ...row, id: "c1" }],
      [],
      "",
    );
    expect(back.categories[0]!.judgingNote).toBe("Bring your own music.");
    expect(back.categories[0]!.prizes).toEqual(["₹10,000", "Trophy", ""]);
    // Nothing typed: nothing saved.
    expect(categoryRow(category, "e1", closesAt, 0).judging).not.toHaveProperty("prizes");
  });

  it("EVT-1 writes a judge to a row and reads it back", () => {
    const j = {
      ...newJudge("j1"),
      name: " Mira Kapoor ",
      role: "Head judge",
      achievement: "National champion",
      about: "Contemporary.",
      socials: {
        ...newJudge("x").socials,
        instagram: "@mira.k",
        website: "mirakapoor.com",
        x: "bad handle",
      },
    };
    const row = judgeRow(j, "e1", "https://img.test/m.jpg", 2);
    expect(row).toMatchObject({
      event_id: "e1",
      name: "Mira Kapoor",
      role_title: "Head judge",
      image_url: "https://img.test/m.jpg",
      position: 2,
      // The unusable handle is dropped, the others are cleaned.
      socials: { instagram: "mira.k", website: "https://mirakapoor.com" },
    });
    const [back] = judgesFromRows([{ ...row, id: "j9" }]);
    expect(back).toMatchObject({
      id: "j9",
      name: "Mira Kapoor",
      role: "Head judge",
      photo: "https://img.test/m.jpg",
    });
    expect(back!.socials.instagram).toBe("mira.k");
    expect(back!.socials.youtube).toBe("");
    expect(judgeRow({ ...j, photo: "" }, "e1", null, 0).image_url).toBeNull();
  });

  it("EVT-1 writes the audience ticket as a one-person category on sale until the ticket window closes", () => {
    const row = audienceRow({ on: true, priceRupees: 200, seats: 150 }, "e1", closesAt, 3);
    expect(row).toMatchObject({
      format: "audience",
      name: "Audience ticket",
      entry_size: 1,
      price_paise: 20000,
      capacity: 150,
      position: 3,
      closes_at: closesAt,
    });
  });

  it("EVT-3 stores price in paise and closes when the ticket window closes", () => {
    const row = categoryRow(category, "e1", closesAt, 2);
    expect(row.price_paise).toBe(25000);
    expect(row.closes_at).toBe(closesAt);
    expect(row.position).toBe(2);
  });

  it("EVT-2 writes score sheets as criteria with a weight and top score", () => {
    const judging = judgingOf(category);
    expect(judging.method).toBe("score");
    expect(judging.criteria[0]).toEqual({ name: "Technique", weight: 1, max: 10 });
    expect(judging).toMatchObject({ drop_high_low: true });
    expect(judgingOf(newCategory("1v1", "c2"))).not.toHaveProperty("drop_high_low");
  });

  it("EVT-1 reads a saved draft back the way it was written", () => {
    const row = categoryRow(category, "e1", closesAt, 0);
    const draft = draftFromRows(
      {
        id: "e1",
        title: "Winter Clash",
        poster_url: "https://x/p.jpg",
        venue: "Hall",
        venue_lat: 12.2958,
        venue_lng: 76.6394,
        city: "Mysuru",
        about: null,
        starts_at: "2026-12-26T05:30:00.000Z",
      },
      [{ ...row, id: "c1", judging: row.judging }],
      ["judge@example.com"],
      "me@upi",
    );
    expect(draft).toMatchObject({
      eventId: "e1",
      date: "2026-12-26",
      time: "11:00",
      poster: "Poster uploaded",
      judgeEmails: ["judge@example.com"],
      upiId: "me@upi",
      venueLat: 12.2958,
      venueLng: 76.6394,
    });
    expect(draft.categories[0]).toMatchObject({
      id: "c1",
      priceRupees: 250,
      method: "score",
      criteria: category.criteria,
    });
  });

  it("EVT-2 saves a category's dance style and its own team size, and reads both back", () => {
    const custom = customCategory(
      { name: "Under 16 showdown", style: " Waacking ", format: "2v2", entrySize: 4 },
      "c9",
    );
    const row = categoryRow(custom, "e1", closesAt, 0);
    expect(row).toMatchObject({
      style: "Waacking",
      name: "Under 16 showdown",
      format: "2v2",
      entry_size: 4,
    });
    expect(categoryRow({ ...custom, style: "" }, "e1", closesAt, 0).style).toBeNull();
    expect(
      audienceRow({ on: true, priceRupees: 0, seats: 10 }, "e1", closesAt, 1).style,
    ).toBeNull();
    const draft = draftFromRows(
      {
        id: "e1",
        title: "T",
        poster_url: null,
        venue: null,
        venue_lat: null,
        venue_lng: null,
        city: null,
        about: null,
        starts_at: null,
      },
      [{ ...row, id: "c9" }],
      [],
      "",
    );
    expect(draft.categories[0]).toMatchObject({
      style: "Waacking",
      name: "Under 16 showdown",
      entrySize: 4,
      format: "2v2",
    });
    const old = draftFromRows(
      {
        id: "e1",
        title: "T",
        poster_url: null,
        venue: null,
        venue_lat: null,
        venue_lng: null,
        city: null,
        about: null,
        starts_at: null,
      },
      [{ ...row, id: "c9", style: null }],
      [],
      "",
    );
    expect(old.categories[0]!.style).toBe("");
  });

  it("EVT-1 reads the audience ticket back into its own panel, not the category list", () => {
    const dancer = { ...categoryRow(category, "e1", closesAt, 0), id: "c1" };
    const audience = {
      ...audienceRow({ on: true, priceRupees: 200, seats: 150 }, "e1", closesAt, 1),
      id: "c2",
    };
    const draft = draftFromRows(
      {
        id: "e1",
        title: "T",
        poster_url: null,
        venue: null,
        venue_lat: null,
        venue_lng: null,
        city: null,
        about: null,
        starts_at: null,
      },
      [dancer, audience],
      [],
      "",
    );
    expect(draft.categories.map((c) => c.id)).toEqual(["c1"]);
    expect(draft.audience).toEqual({ on: true, priceRupees: 200, seats: 150 });
  });

  it("EVT-1 skips a category whose format is unknown", () => {
    const row = { ...categoryRow(category, "e1", closesAt, 0), id: "c1", format: "mystery" };
    const draft = draftFromRows(
      {
        id: "e1",
        title: "T",
        poster_url: null,
        venue: null,
        venue_lat: null,
        venue_lng: null,
        city: null,
        about: null,
        starts_at: null,
      },
      [row],
      [],
      "",
    );
    expect(draft.categories).toEqual([]);
  });

  it("makes a web address from the title", () => {
    expect(eventSlug("Winter Clash 2026!", "-ab12")).toBe("winter-clash-2026-ab12");
    expect(eventSlug("!!", "-x")).toBe("event-x");
  });

  it("shows IST clock times", () => {
    expect(istDay("2026-12-20T18:29:00Z")).toBe("2026-12-20");
    expect(istClock("2026-12-26T05:30:00Z")).toBe("11:00");
  });

  it("EVT-3 counts only entries that hold a seat", () => {
    expect(holdsSeat("approved")).toBe(true);
    expect(holdsSeat("pending_payment")).toBe(true);
    expect(holdsSeat("cancelled")).toBe(false);
    expect(holdsSeat("rejected")).toBe(false);
  });
});

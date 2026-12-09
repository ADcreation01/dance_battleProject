import { describe, expect, it } from "vitest";
import { categories, events } from "@/lib/mock/data";
import { boards, championOf, flows, liveBattles } from "@/lib/mock/show";
import { filterEvents, type EventFilters } from "./filter";

const ids = (filters: EventFilters) =>
  filterEvents(events, categories, filters).map((event) => event.id);

describe("PUB-2 and SHR-1: browsing events", () => {
  it("shows upcoming events soonest first", () => {
    expect(ids({ status: "upcoming" })).toEqual([
      "winter-clash",
      "cypher-city-3",
      "krump-kingdom",
      "pop-lock-delhi",
    ]);
  });

  it("shows past events newest first", () => {
    expect(ids({ status: "past" })[0]).toBe("cypher-city-2");
  });

  it("filters by city, style, month and format", () => {
    expect(ids({ status: "upcoming", city: "Pune" })).toEqual(["krump-kingdom"]);
    expect(ids({ status: "upcoming", style: "Popping" })).toEqual([
      "cypher-city-3",
      "pop-lock-delhi",
    ]);
    expect(ids({ status: "upcoming", month: "2027-01" })).toEqual(["cypher-city-3"]);
    expect(ids({ status: "upcoming", format: "solo_stage" })).toEqual(["winter-clash"]);
  });

  it("returns nothing when no event matches all filters", () => {
    expect(ids({ status: "upcoming", city: "Pune", style: "Popping" })).toEqual([]);
  });
});

describe("PUB-1: sample data holds together", () => {
  it("has six past events, each with a champion", () => {
    const past = ids({ status: "past" });
    expect(past).toHaveLength(6);
    for (const id of past) {
      const champions = categories.filter((c) => c.eventId === id && championOf(c.id));
      expect(champions.length, id).toBeGreaterThan(0);
    }
  });

  it("points every battle, flow and board at a real category", () => {
    const known = new Set(categories.map((c) => c.id));
    for (const [eventId, battle] of Object.entries(liveBattles)) {
      expect(categories.find((c) => c.id === battle.categoryId)?.eventId).toBe(eventId);
    }
    for (const id of [...Object.keys(flows), ...Object.keys(boards)]) {
      expect(known.has(id), id).toBe(true);
    }
  });
});

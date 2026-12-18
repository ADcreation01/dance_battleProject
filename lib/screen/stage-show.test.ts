import { describe, expect, it } from "vitest";
import { MAX_PLACEMENTS, toStageShow, type StageEntry } from "./stage-show";

// AUD-1, STG-4: the projector's audition and solo stage views, from public rows only.
const entries: StageEntry[] = [
  { id: "e1", name: "Raze", handle: "raze", crew_slug: null },
  { id: "e2", name: "Nova", handle: null, crew_slug: "urban-pulse" },
  { id: "e3", name: null, handle: null, crew_slug: null },
];
const category = { name: "Open auditions", judging: { performance_seconds: 90 } };

describe("AUD-1 audition on the battle screen", () => {
  it("shows the artist the host called, with the time each artist gets", () => {
    const show = toStageShow({ mode: "audition", category, entries, entryId: "e1", ranking: [] });
    expect(show.onStage).toEqual({ name: "Raze", note: "@raze" });
    expect(show.seconds).toBe(90);
    expect(show.total).toBe(3);
  });

  it("uses the crew when there is no handle, and a plain word for an unnamed entry", () => {
    expect(
      toStageShow({ mode: "audition", category, entries, entryId: "e2", ranking: [] }).onStage,
    ).toEqual({ name: "Nova", note: "urban-pulse" });
    expect(
      toStageShow({ mode: "audition", category, entries, entryId: "e3", ranking: [] }).onStage,
    ).toEqual({ name: "Artist", note: "" });
  });

  it("shows nobody on stage between artists or for an entry that is not approved", () => {
    expect(
      toStageShow({ mode: "audition", category, entries, entryId: null, ranking: [] }).onStage,
    ).toBeNull();
    expect(
      toStageShow({ mode: "audition", category, entries, entryId: "gone", ranking: [] }).onStage,
    ).toBeNull();
  });

  it("falls back to 60 seconds and never shows placements for an audition", () => {
    const show = toStageShow({
      mode: "audition",
      category: { name: "Auditions", judging: {} },
      entries,
      entryId: null,
      ranking: [{ name: "Raze", place: 1, tied: false, total: 9 }],
    });
    expect(show.seconds).toBe(60);
    expect(show.placements).toEqual([]);
  });
});

describe("STG-4 solo stage on the battle screen", () => {
  const ranking = [
    { name: "Nova", place: 2, tied: false, total: 17.5 },
    { name: "Raze", place: 1, tied: false, total: 19 },
    { name: null, place: 3, tied: true, total: null },
  ];

  it("shows no placements until the organizer publishes them", () => {
    const show = toStageShow({ mode: "score", category, entries, entryId: null, ranking: [] });
    expect(show.placements).toEqual([]);
    expect(show.onStage).toBeNull();
  });

  it("lists published placements best first, and hides totals the organizer kept private", () => {
    const show = toStageShow({ mode: "score", category, entries, entryId: null, ranking });
    expect(show.placements).toEqual([
      { place: 1, name: "Raze", tied: false, total: 19 },
      { place: 2, name: "Nova", tied: false, total: 17.5 },
      { place: 3, name: "Unknown", tied: true, total: null },
    ]);
  });

  it("shows only the first few placements so the list fits the screen", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      name: `Dancer ${i + 1}`,
      place: i + 1,
      tied: false,
      total: null,
    }));
    const show = toStageShow({ mode: "score", category, entries, entryId: null, ranking: many });
    expect(show.placements).toHaveLength(MAX_PLACEMENTS);
    expect(show.placements[0]!.place).toBe(1);
  });
});

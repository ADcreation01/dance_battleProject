import { describe, expect, it } from "vitest";
import { breakTie, rankEntries, type Entry, type Rules } from "./ranking";

const criteria = ["Technique", "Musicality", "Expression", "Creativity", "Presentation"].map(
  (name) => ({ name, weight: 1, max: 10 }),
);
const rules: Rules = { criteria, dropHighLow: false };
const sheet = (judge: string, v: number[]) => ({ judge, values: v });
const flat = (n: number) => [n, n, n, n, n];

const entry = (id: string, totals: number[], penalty = 0): Entry => ({
  id,
  name: id,
  penalty,
  sheets: totals.map((t, i) => sheet(`j${i + 1}`, flat(t / 5))),
});

describe("STG-2 weighted totals and averages", () => {
  it("averages the judges' totals and ranks highest first", () => {
    const ranked = rankEntries([entry("A", [40, 40, 40]), entry("B", [45, 45, 45])], rules);
    expect(ranked.map((r) => [r.id, r.place, r.total])).toEqual([
      ["B", 1, 45],
      ["A", 2, 40],
    ]);
  });

  it("applies each criterion's weight", () => {
    const weighted = [
      { name: "Technique", weight: 2, max: 10 },
      { name: "Musicality", weight: 1, max: 10 },
    ];
    const e: Entry = { id: "A", name: "A", penalty: 0, sheets: [sheet("j1", [8, 6])] };
    expect(rankEntries([e], { criteria: weighted, dropHighLow: false })[0]!.total).toBe(22);
  });

  it("drops the highest and lowest judge total when there are 3 or more", () => {
    const e = entry("A", [10, 40, 50, 41]);
    const [r] = rankEntries([e], { ...rules, dropHighLow: true });
    expect(r!.average).toBe(40.5);
    expect(
      r!.judgeTotals
        .filter((t) => t.dropped)
        .map((t) => t.total)
        .sort(),
    ).toEqual([10, 50]);
  });

  it("does not drop anything with fewer than 3 judges", () => {
    const [r] = rankEntries([entry("A", [30, 40])], { ...rules, dropHighLow: true });
    expect(r!.average).toBe(35);
    expect(r!.judgeTotals.some((t) => t.dropped)).toBe(false);
  });

  it("subtracts penalties, never going below zero", () => {
    expect(rankEntries([entry("A", [40, 40, 40], 1)], rules)[0]!.total).toBe(39);
    expect(rankEntries([entry("A", [3, 3, 3], 10)], rules)[0]!.total).toBe(0);
  });

  it("ignores a sheet that is not finished", () => {
    const e: Entry = {
      id: "A",
      name: "A",
      penalty: 0,
      sheets: [sheet("j1", flat(8)), { judge: "j2", values: [9, 9, null, 9, 9] }],
    };
    expect(rankEntries([e], rules)[0]!.judgeTotals).toHaveLength(1);
  });

  it("lists entries with no scores last", () => {
    const ranked = rankEntries(
      [{ id: "Z", name: "Z", penalty: 0, sheets: [] }, entry("A", [30])],
      rules,
    );
    expect(ranked.map((r) => r.id)).toEqual(["A", "Z"]);
  });
});

describe("STG-3 tie-breaks", () => {
  // Both total 40 on average; B is stronger on Technique (index 0).
  const a: Entry = { id: "A", name: "A", penalty: 0, sheets: [sheet("j1", [6, 9, 9, 8, 8])] };
  const b: Entry = { id: "B", name: "B", penalty: 0, sheets: [sheet("j1", [10, 6, 8, 8, 8])] };

  it("breaks a tie by the chosen criterion first", () => {
    const ranked = rankEntries([a, b], { ...rules, tieBreakCriterion: 0 });
    expect(ranked.map((r) => [r.id, r.place, r.tied])).toEqual([
      ["B", 1, false],
      ["A", 2, false],
    ]);
  });

  it("then by the head judge's own total", () => {
    const x: Entry = {
      id: "X",
      name: "X",
      penalty: 0,
      sheets: [sheet("head", flat(9)), sheet("j2", flat(7))],
    };
    const y: Entry = {
      id: "Y",
      name: "Y",
      penalty: 0,
      sheets: [sheet("head", flat(7)), sheet("j2", flat(9))],
    };
    const ranked = rankEntries([y, x], { ...rules, headJudge: "head" });
    expect(ranked[0]!.id).toBe("X");
    expect(ranked[0]!.tied).toBe(false);
  });

  it("shares the place and flags the tie when nothing separates them", () => {
    const ranked = rankEntries([entry("A", [40]), entry("B", [40]), entry("C", [30])], rules);
    expect(ranked.map((r) => [r.id, r.place, r.tied])).toEqual([
      ["A", 1, true],
      ["B", 1, true],
      ["C", 3, false],
    ]);
  });
});

describe("STG-3 the organizer breaks a tie that is still level", () => {
  const level = () => rankEntries([entry("A", [40]), entry("B", [40]), entry("C", [30])], rules);

  it("puts the chosen entry first and gives each a place of its own", () => {
    const result = breakTie(level(), "B");
    expect(result.map((r) => [r.id, r.place, r.tied])).toEqual([
      ["B", 1, false],
      ["A", 2, false],
      ["C", 3, false],
    ]);
  });

  it("changes nothing for an entry that is not in a tie", () => {
    expect(breakTie(level(), "C").map((r) => r.id)).toEqual(["A", "B", "C"]);
  });
});

// The same fixture as supabase/tests/judging.test.sql, which checks `compute_stage_ranking`. If the
// two ever disagree, one of them has drifted from STG-2 and STG-3.
describe("STG-2, STG-3 same fixture as the SQL function", () => {
  const solo: Rules = {
    criteria: [
      { name: "Technique", weight: 2, max: 10 },
      { name: "Musicality", weight: 1, max: 10 },
    ],
    dropHighLow: true,
    tieBreakCriterion: 0,
    headJudge: "j4",
  };
  // Each judge's [Technique, Musicality], judges j1 to j4 (j4 is the head judge).
  const sheets = (rows: [number, number][]) =>
    rows.map((values, i) => ({ judge: `j${i + 1}`, values }));
  const fixture: Entry[] = [
    {
      id: "1",
      name: "Asha",
      penalty: 1.5,
      sheets: sheets([
        [8, 6],
        [9, 7],
        [7, 5],
        [8, 8],
      ]),
    },
    {
      id: "2",
      name: "Bela",
      penalty: 0,
      sheets: sheets([
        [10, 4],
        [7, 7],
        [8, 8],
        [9, 3],
      ]),
    },
    {
      id: "3",
      name: "Chitra",
      penalty: 0,
      sheets: sheets([
        [9, 5],
        [8, 6],
        [7, 8],
        [8, 7],
      ]),
    },
    { id: "4", name: "Dev", penalty: 0, sheets: [] },
    {
      id: "5",
      name: "Esha",
      penalty: 0,
      sheets: sheets([
        [9, 5],
        [8, 6],
        [7, 8],
        [8, 7],
      ]),
    },
  ];

  it("gives the places, totals and shared places the SQL function gives", () => {
    const ranked = rankEntries(fixture, solo);
    const line = ranked
      .map((r) => `${r.name}:${r.place}:${r.total.toFixed(2)}:${r.tied ? "t" : "f"}`)
      .sort((a, b) => Number(a.split(":")[1]) - Number(b.split(":")[1]) || a.localeCompare(b))
      .join(",");
    expect(line).toBe("Bela:1:22.50:f,Chitra:2:22.50:t,Esha:2:22.50:t,Asha:4:21.50:f,Dev:5:0.00:f");
  });

  it("shows the average before the penalty, as the SQL function does", () => {
    const asha = rankEntries(fixture, solo).find((r) => r.name === "Asha")!;
    expect([asha.average, asha.penalty, asha.total]).toEqual([23, 1.5, 21.5]);
  });
});

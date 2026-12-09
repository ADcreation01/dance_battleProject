import { describe, expect, it } from "vitest";
import {
  judgeNames,
  penaltyNotes,
  resultsStage,
  toBoard,
  toPublishMode,
  toRanked,
  type PublicResultRow,
} from "./results-rows";

const rank = (id: string, name: string, place: number, total: number) => ({
  entry_id: id,
  name,
  place,
  average: total + 1,
  penalty: 1,
  total,
  tied: false,
});

describe("STG-4 results rows", () => {
  it("reads the publish mode and treats anything else as not published", () => {
    expect(toPublishMode("totals")).toBe("totals");
    expect(toPublishMode("full")).toBe("full");
    expect(toPublishMode("none")).toBe("none");
    expect(toPublishMode(null)).toBe("none");
  });

  it("takes results from the final, else the first stage, never a bracket", () => {
    const stages = [
      { id: "b", kind: "bracket", position: 0 },
      { id: "p", kind: "prelim", position: 1 },
      { id: "f", kind: "final", position: 2 },
    ];
    expect(resultsStage(stages)?.id).toBe("f");
    expect(resultsStage(stages.slice(0, 2))?.id).toBe("p");
    expect(resultsStage(stages.slice(0, 1))).toBeNull();
  });

  it("STG-2 joins the ranking with each judge's total, numbers sent as text included", () => {
    const ranked = toRanked(
      [rank("a", "Asha", 1, 25)],
      [
        {
          entry_id: "a",
          judge_id: "j1",
          judge: "Kaizen",
          total: "30.00" as unknown as number,
          dropped: true,
        },
        { entry_id: "a", judge_id: "j2", judge: "Lumen", total: 26, dropped: false },
        { entry_id: "b", judge_id: "j2", judge: "Lumen", total: 24, dropped: false },
      ],
    );
    expect(ranked[0]!.judgeTotals).toEqual([
      { judge: "Kaizen", total: 30, dropped: true },
      { judge: "Lumen", total: 26, dropped: false },
    ]);
    expect(judgeNames(ranked)).toEqual(["Kaizen", "Lumen"]);
  });

  it("STG-1 writes penalties as a note per entry", () => {
    expect(
      penaltyNotes([
        { entry_id: "a", kind: "overtime", points: 1 },
        { entry_id: "a", kind: "fall", points: 0.5 },
        { entry_id: "b", kind: "props", points: 2 },
      ]),
    ).toEqual({ a: "Overtime (−1), Fall (−0.5)", b: "Prop left on stage (−2)" });
  });

  describe("public board", () => {
    const row = (name: string, place: number, over: Partial<PublicResultRow>): PublicResultRow => ({
      entry_id: name,
      name,
      place,
      tied: false,
      total: null,
      mode: "placements",
      judges: null,
      ...over,
    });

    it("has no board before anything is published or scored", () => {
      expect(toBoard([])).toBeNull();
      expect(toBoard([row("Asha", 1, { mode: "none" })])).toBeNull();
    });

    it("STG-4 placements show the order and no scores", () => {
      const board = toBoard([row("Bela", 2, {}), row("Asha", 1, {})])!;
      expect(board.rows.map((r) => r.name)).toEqual(["Asha", "Bela"]);
      expect(board.rows.every((r) => r.score === undefined && r.judgeScores === undefined)).toBe(
        true,
      );
      expect(board.publish).toBe("placements");
    });

    it("STG-4 totals show each total", () => {
      const board = toBoard([row("Asha", 1, { mode: "totals", total: 25 })])!;
      expect(board.rows[0]!.score).toBe(25);
      expect(board.rows[0]!.judgeScores).toBeUndefined();
    });

    it("STG-4 full sheets line the judges up as columns", () => {
      const board = toBoard([
        row("Asha", 1, {
          mode: "full",
          total: 25,
          judges: [
            { judge: "Lumen", total: 26, dropped: false },
            { judge: "Kaizen", total: 30, dropped: true },
          ],
        }),
        row("Bela", 2, {
          mode: "full",
          total: 24,
          judges: [{ judge: "Kaizen", total: 24, dropped: false }],
        }),
      ])!;
      expect(board.judges).toEqual(["Kaizen", "Lumen"]);
      expect(board.rows[0]!.judgeScores).toEqual([30, 26]);
      expect(board.rows[1]!.judgeScores![0]).toBe(24);
      expect(board.rows[1]!.judgeScores![1]).toBeNaN();
    });
  });
});

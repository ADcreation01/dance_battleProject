import { describe, expect, it } from "vitest";
import {
  criteriaOf,
  decisionLabel,
  fromPoints,
  methodOf,
  performanceSeconds,
  pickStage,
  toAuditionQueue,
  toControlStages,
  toPoints,
} from "./stage-rows";

describe("JDG-4 score sheet from category settings", () => {
  it("reads criteria with the database's defaults and skips broken ones", () => {
    expect(
      criteriaOf({
        criteria: [
          { name: "Technique", weight: 2, max: 10 },
          { name: "Musicality" },
          { weight: 3 },
          { name: "", weight: 1 },
          { name: "Flow", weight: -1, max: 0 },
        ],
      }),
    ).toEqual([
      { name: "Technique", weight: 2, max: 10 },
      { name: "Musicality", weight: 1, max: 10 },
      { name: "Flow", weight: 1, max: 10 },
    ]);
  });

  it("has no sheet when the category sets none", () => {
    expect(criteriaOf({})).toEqual([]);
    expect(criteriaOf(null)).toEqual([]);
    expect(criteriaOf({ criteria: "x" })).toEqual([]);
  });
});

describe("AUD-2 how an audition is decided", () => {
  it("maps the decision type and defaults to pass or fail", () => {
    expect(methodOf({ decision_type: "points" })).toBe("points");
    expect(methodOf({ decision_type: "running_rank" })).toBe("rank");
    expect(methodOf({ decision_type: "pass_fail" })).toBe("pass_fail");
    expect(methodOf({})).toBe("pass_fail");
  });

  it("keeps performance time between 10 seconds and an hour, 60 by default", () => {
    expect(performanceSeconds({})).toBe(60);
    expect(performanceSeconds({ performance_seconds: 90 })).toBe(90);
    expect(performanceSeconds({ performance_seconds: 2 })).toBe(10);
    expect(performanceSeconds({ performance_seconds: 99999 })).toBe(3600);
  });

  it("sends the 10-chip sheet on the 0 to 100 scale and reads it back", () => {
    expect(toPoints(7)).toBe(70);
    expect(fromPoints(70)).toBe(7);
    expect(decisionLabel({ entry_id: "e", decision: null, points: 80, rank_position: null })).toBe(
      "8 points",
    );
    expect(
      decisionLabel({ entry_id: "e", decision: "pass", points: null, rank_position: null }),
    ).toBe("PASS");
    expect(decisionLabel({ entry_id: "e", decision: null, points: null, rank_position: 3 })).toBe(
      "Place 3",
    );
  });
});

describe("AUD-1 stage and running order", () => {
  it("picks the live stage, else the first open one, never a bracket", () => {
    const stages = [
      { id: "b", kind: "bracket", position: 0, status: "live" },
      { id: "p", kind: "prelim", position: 1, status: "pending" },
      { id: "f", kind: "final", position: 2, status: "live" },
      { id: "d", kind: "prelim", position: 0, status: "done" },
    ];
    expect(pickStage(stages)?.id).toBe("f");
    expect(pickStage(stages.filter((s) => s.id !== "f"))?.id).toBe("p");
    expect(pickStage([stages[0]!])).toBeNull();
  });

  it("builds the queue in running order with names and statuses", () => {
    const { queue, artists } = toAuditionQueue([
      { entry_id: "x", name: "Tara", entry_no: 4, queue_position: 1, queue_status: "on_stage" },
      { entry_id: "y", name: null, entry_no: 9, queue_position: 2, queue_status: "waiting" },
      { entry_id: "z", name: "Sly", entry_no: 6, queue_position: 3, queue_status: "absent" },
    ]);
    expect(queue.order).toEqual(["x", "y", "z"]);
    expect(queue.status).toEqual({ x: "stage", y: "waiting", z: "absent" });
    expect(artists.map((a) => a.name)).toEqual(["Tara", "Entry 9", "Sly"]);
    expect(artists[2]!.absent).toBe(true);
  });
});

describe("LIVE-1 stages the host can open", () => {
  it("lists non-bracket stages with the mode their category needs", () => {
    const row = (
      id: string,
      format: string,
      kind = "prelim",
      position = 0,
      judging: unknown = {},
    ) => ({
      id,
      kind,
      position,
      status: "pending",
      categories: { id: `c-${id}`, name: id.toUpperCase(), format, judging },
    });
    const stages = toControlStages([
      row("b", "1v1", "bracket"),
      row("s", "solo_stage", "final", 2),
      row("a", "audition", "prelim", 1, { performance_seconds: 90 }),
    ]);
    expect(stages.map((s) => [s.id, s.mode, s.seconds])).toEqual([
      ["a", "audition", 90],
      ["s", "score", 60],
    ]);
    expect(stages[0]!.categoryId).toBe("c-a");
  });
});

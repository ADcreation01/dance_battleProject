import { describe, expect, it } from "vitest";
import { battleWinner, tallyRound, turnAt } from "./run";
import { callNext, markAbsent, moveItem, onStage, reinstate, type AuditionQueue } from "./queue";

describe("LIVE-1 up-next order", () => {
  it("moves an item and ignores moves off the ends", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
  });
});

describe("AUD-1 audition queue", () => {
  const queue: AuditionQueue = {
    order: ["t", "s", "i", "d"],
    status: { t: "stage", s: "waiting", i: "waiting", d: "waiting" },
  };

  it("calls the next waiting artist and marks the one on stage done", () => {
    const next = callNext(queue);
    expect(next.status).toEqual({ t: "done", s: "stage", i: "waiting", d: "waiting" });
    expect(onStage(next)).toBe("s");
  });

  it("leaves nobody on stage when the queue runs out", () => {
    const last = callNext(callNext(callNext(callNext(queue))));
    expect(onStage(last)).toBeUndefined();
    expect(Object.values(last.status).every((s) => s === "done")).toBe(true);
  });

  it("sends an absent artist to the end and skips them when calling", () => {
    const away = markAbsent(queue, "s");
    expect(away.order).toEqual(["t", "i", "d", "s"]);
    expect(callNext(away).status.i).toBe("stage");
    expect(callNext(away).status.s).toBe("absent");
  });

  it("brings a late artist back into the waiting line", () => {
    expect(reinstate(markAbsent(queue, "s"), "s").status.s).toBe("waiting");
  });
});

describe("BAT-3 reading the judges' votes", () => {
  it("takes the majority", () => {
    expect(tallyRound(["a", "b", "a"])).toBe("a");
    expect(tallyRound(["b", "b", "tie"])).toBe("b");
  });

  it("extends on a judges' tie or a majority of tie votes", () => {
    expect(tallyRound(["a", "b", "tie"])).toBe("tie");
    expect(tallyRound(["tie", "tie", "a"])).toBe("tie");
    expect(tallyRound(["a", "b"])).toBe("tie");
  });

  it("decides the battle when one side wins more than half the rounds", () => {
    expect(battleWinner(["a", "b"], 3)).toBeNull();
    expect(battleWinner(["a", "b", "a"], 3)).toBe("a");
    expect(battleWinner(["a", "tie", "b", "b"], 3)).toBe("b");
    expect(battleWinner(["a"], 2)).toBeNull();
    expect(battleWinner(["a", "a"], 2)).toBe("a");
  });
});

describe("BAT-7 timed battle turns", () => {
  it("alternates sides every turn and counts down to the switch", () => {
    expect(turnAt(0, 30)).toEqual({ side: "a", secondsToSwitch: 30, slot: 0 });
    expect(turnAt(29, 30)).toMatchObject({ side: "a", secondsToSwitch: 1 });
    expect(turnAt(30, 30)).toMatchObject({ side: "b", slot: 1 });
    expect(turnAt(61, 30).side).toBe("a");
  });
});

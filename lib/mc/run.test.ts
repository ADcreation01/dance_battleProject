import { describe, expect, it } from "vitest";
import {
  absences,
  buildRun,
  nextMove,
  resultLine,
  type McArtist,
  type McBattle,
  type McInput,
  type McSide,
} from "./run";

const side = (id: string, name: string): McSide => ({ id, name });
const raze = side("raze", "Raze");
const kai = side("kai", "Kai");
const mo = side("mo", "Mo");
const zed = side("zed", "Zed");

function battle(over: Partial<McBattle> & Pick<McBattle, "id" | "slot">): McBattle {
  return {
    stageId: "br",
    a: raze,
    b: kai,
    rounds: 2,
    round: 1,
    status: "pending",
    revealed: false,
    winnerId: null,
    walkover: false,
    maxExtensions: 3,
    ...over,
  };
}

const idle = { screen: "waiting", battleId: null, categoryId: null, entryId: null };

/** A popping bracket, then an audition, then a solo stage: the three formats of one night. */
function night(over: Partial<McInput> = {}): McInput {
  return {
    categories: [
      { id: "pop", name: "Popping", position: 0 },
      { id: "aud", name: "Audition", position: 1 },
      { id: "solo", name: "Solo", position: 2 },
    ],
    stages: [
      { id: "br", categoryId: "pop", mode: "bracket", position: 0, status: "pending" },
      { id: "au", categoryId: "aud", mode: "audition", position: 0, status: "pending" },
      { id: "so", categoryId: "solo", mode: "solo", position: 0, status: "pending" },
    ],
    battles: [
      battle({ id: "b1", slot: 0 }),
      battle({ id: "b2", slot: 1, a: mo, b: zed }),
      battle({
        id: "b3",
        slot: 2,
        a: { id: null, name: "To be decided" },
        b: { id: null, name: "To be decided" },
      }),
    ],
    artists: {
      au: [
        { entryId: "t", name: "Tara", status: "waiting" },
        { entryId: "s", name: "Sam", status: "waiting" },
      ],
      so: [{ entryId: "x", name: "Xena", status: "waiting" }],
    },
    live: idle,
    progress: null,
    ...over,
  };
}

const live = (battleId: string, categoryId = "pop") => ({
  screen: "battle",
  battleId,
  categoryId,
  entryId: null,
});

describe("LIVE-5 the run in order", () => {
  it("lists categories in the setup order, with the first battle as next", () => {
    const run = buildRun(night());
    expect(run.map((s) => s.title)).toEqual([
      "Popping · Battles",
      "Audition · Audition",
      "Solo · Solo stage",
    ]);
    expect(run[0].status).toBe("next");
    expect(run[0].rows.map((r) => r.status)).toEqual(["next", "later", "later"]);
    expect(run[0].rows[2].detail).toBe("Waiting for earlier battles");
  });

  it("follows the category order, not the stage position", () => {
    const run = buildRun(
      night({
        categories: [
          { id: "pop", name: "Popping", position: 2 },
          { id: "aud", name: "Audition", position: 0 },
          { id: "solo", name: "Solo", position: 1 },
        ],
      }),
    );
    expect(run.map((s) => s.categoryName)).toEqual(["Audition", "Solo", "Popping"]);
  });

  it("shows the live battle as now and the finished one with its result", () => {
    const run = buildRun(
      night({
        battles: [
          battle({ id: "b1", slot: 0, status: "decided", winnerId: "raze", won: { a: 2, b: 1 } }),
          battle({ id: "b2", slot: 1, a: mo, b: zed, status: "live", round: 1 }),
        ],
        live: live("b2"),
        progress: { votesIn: 2, judges: 3 },
      }),
    );
    expect(run[0].status).toBe("now");
    expect(run[0].rows[0]).toMatchObject({ status: "done", detail: "Raze beat Kai 2–1" });
    expect(run[0].rows[1]).toMatchObject({
      status: "now",
      detail: "Round 1 of 2 · 2 of 3 judges in",
    });
  });

  it("marks what follows the live battle as next, so the MC can say who is coming", () => {
    const run = buildRun(
      night({
        battles: [
          battle({ id: "b1", slot: 0, status: "live" }),
          battle({ id: "b2", slot: 1, a: mo, b: zed }),
        ],
        live: live("b1"),
      }),
    );
    expect(run[0].rows.map((r) => r.status)).toEqual(["now", "next"]);
  });

  it("names the winner without a score when it was picked by hand", () => {
    expect(
      resultLine(
        battle({ id: "m", slot: 0, status: "decided", winnerId: "kai", won: { a: 0, b: 0 } }),
      ),
    ).toBe("Kai won");
  });

  it("marks a walkover with W/O", () => {
    expect(
      resultLine(battle({ id: "w", slot: 0, status: "decided", winnerId: "raze", walkover: true })),
    ).toBe("Raze through by walkover (W/O)");
  });

  it("shows audition artists by status and the first waiting one as next", () => {
    const artists: McArtist[] = [
      { entryId: "t", name: "Tara", status: "done" },
      { entryId: "s", name: "Sam", status: "on_stage" },
      { entryId: "i", name: "Ivy", status: "absent" },
      { entryId: "d", name: "Dev", status: "waiting" },
    ];
    const run = buildRun(
      night({
        stages: [{ id: "au", categoryId: "aud", mode: "audition", position: 0, status: "live" }],
        battles: [],
        artists: { au: artists },
        live: { screen: "audition", battleId: null, categoryId: "aud", entryId: "s" },
      }),
    );
    expect(run[0].status).toBe("now");
    expect(run[0].rows.map((r) => r.status)).toEqual(["done", "now", "absent", "next"]);
  });
});

describe("LIVE-5 complete and go next: bracket", () => {
  it("starts the first battle when nothing is on", () => {
    const move = nextMove(night());
    expect(move).toMatchObject({ kind: "go", steps: [{ rpc: "start_battle", battle: "b1" }] });
  });

  it("waits while judges are still voting and offers to show the votes that are in", () => {
    const move = nextMove(
      night({
        battles: [battle({ id: "b1", slot: 0, status: "live" })],
        live: live("b1"),
        progress: { votesIn: 2, judges: 3 },
      }),
    );
    expect(move).toMatchObject({
      kind: "wait",
      hint: "2 of 3 judges have voted.",
      reveal: [{ rpc: "close_round", battle: "b1" }],
    });
  });

  it("runs the next planned round after a closed round", () => {
    const move = nextMove(
      night({
        battles: [battle({ id: "b1", slot: 0, status: "live", revealed: true })],
        live: live("b1"),
      }),
    );
    expect(move).toMatchObject({
      kind: "go",
      label: "Next round",
      steps: [{ rpc: "next_round", battle: "b1" }],
    });
  });

  it("runs an extension round when the planned rounds are level", () => {
    const move = nextMove(
      night({
        battles: [battle({ id: "b1", slot: 0, status: "live", revealed: true, round: 2 })],
        live: live("b1"),
      }),
    );
    expect(move).toMatchObject({ kind: "go", label: "Extension round" });
  });

  it("asks a person to pick once the extension rounds are used up, and never picks itself", () => {
    const move = nextMove(
      night({
        battles: [battle({ id: "b1", slot: 0, status: "live", revealed: true, round: 5 })],
        live: live("b1"),
      }),
    );
    expect(move).toMatchObject({ kind: "pick", battle: "b1", sides: [raze, kai] });
    expect("steps" in move).toBe(false);
  });

  it("starts the next battle after one is decided, and says how the last one went", () => {
    const move = nextMove(
      night({
        battles: [
          battle({ id: "b1", slot: 0, status: "decided", winnerId: "kai", won: { a: 0, b: 2 } }),
          battle({ id: "b2", slot: 1, a: mo, b: zed }),
        ],
        live: live("b1"),
      }),
    );
    expect(move).toMatchObject({ kind: "go", steps: [{ rpc: "start_battle", battle: "b2" }] });
    expect(move.hint).toContain("Kai beat Raze 2–0");
  });

  it("does not skip an unready battle to start a later one", () => {
    const move = nextMove(
      night({
        stages: [{ id: "br", categoryId: "pop", mode: "bracket", position: 0, status: "live" }],
        battles: [
          battle({ id: "b1", slot: 0, status: "decided", winnerId: "raze" }),
          battle({ id: "b3", slot: 1, a: raze, b: { id: null, name: "To be decided" } }),
        ],
        artists: {},
        live: idle,
      }),
    );
    expect(move.kind).toBe("wait");
  });
});

describe("LIVE-5 complete and go next: audition and solo stage", () => {
  const auditionLive = (artists: McArtist[]): McInput =>
    night({
      stages: [
        { id: "au", categoryId: "aud", mode: "audition", position: 0, status: "live" },
        { id: "so", categoryId: "solo", mode: "solo", position: 0, status: "pending" },
      ],
      battles: [],
      artists: { au: artists, so: [{ entryId: "x", name: "Xena", status: "waiting" }] },
      live: { screen: "audition", battleId: null, categoryId: "aud", entryId: "t" },
    });

  it("calls the first artist of an audition that is open and empty on stage", () => {
    const move = nextMove(auditionLive([{ entryId: "t", name: "Tara", status: "waiting" }]));
    expect(move).toMatchObject({
      kind: "go",
      label: "Call first artist",
      steps: [{ rpc: "call_next_audition", stage: "au" }],
    });
  });

  it("finishes the artist on stage and calls the next one", () => {
    const move = nextMove(
      auditionLive([
        { entryId: "t", name: "Tara", status: "on_stage" },
        { entryId: "s", name: "Sam", status: "waiting" },
      ]),
    );
    expect(move).toMatchObject({
      kind: "go",
      label: "Done, next artist",
      hint: "Up next: Sam.",
      steps: [{ rpc: "call_next_audition", stage: "au" }],
    });
  });

  it("finishes the last artist, closes the audition and opens the solo stage", () => {
    const move = nextMove(auditionLive([{ entryId: "t", name: "Tara", status: "on_stage" }]));
    expect(move).toMatchObject({
      kind: "go",
      label: "Finish audition",
      steps: [
        { rpc: "call_next_audition", stage: "au" },
        { rpc: "close_stage", stage: "au" },
        { rpc: "open_stage", stage: "so", mode: "score", category: "solo" },
      ],
    });
  });

  it("does not wait for an absent artist: they can be called back from the control screen", () => {
    const move = nextMove(
      auditionLive([
        { entryId: "t", name: "Tara", status: "on_stage" },
        { entryId: "s", name: "Sam", status: "absent" },
      ]),
    );
    expect(move).toMatchObject({ label: "Finish audition" });
  });

  it("closes an open solo stage and ends the show when it is the last item", () => {
    const move = nextMove(
      night({
        stages: [{ id: "so", categoryId: "solo", mode: "solo", position: 0, status: "live" }],
        battles: [],
        artists: { so: [{ entryId: "x", name: "Xena", status: "waiting" }] },
        live: { screen: "score", battleId: null, categoryId: "solo", entryId: null },
      }),
    );
    expect(move).toMatchObject({
      kind: "go",
      label: "Close scoring",
      steps: [{ rpc: "close_stage", stage: "so" }],
    });
    expect(move.hint).toContain("end of the show");
  });

  it("opens a solo stage that has not started", () => {
    const move = nextMove(
      night({
        stages: [{ id: "so", categoryId: "solo", mode: "solo", position: 0, status: "pending" }],
        battles: [],
        artists: { so: [{ entryId: "x", name: "Xena", status: "waiting" }] },
      }),
    );
    expect(move).toMatchObject({
      kind: "go",
      steps: [{ rpc: "open_stage", stage: "so", mode: "score", category: "solo" }],
    });
  });

  it("says the show is finished when every stage is done", () => {
    const move = nextMove(
      night({
        stages: [
          { id: "br", categoryId: "pop", mode: "bracket", position: 0, status: "done" },
          { id: "au", categoryId: "aud", mode: "audition", position: 0, status: "done" },
          { id: "so", categoryId: "solo", mode: "solo", position: 0, status: "done" },
        ],
        battles: [battle({ id: "b1", slot: 0, status: "decided", winnerId: "raze" })],
      }),
    );
    expect(move.kind).toBe("end");
  });
});

describe("LIVE-5 somebody did not turn up", () => {
  it("offers a walkover for either side of the battle that is next", () => {
    expect(absences(night())).toEqual([
      { label: "Raze did not turn up", steps: [{ rpc: "mark_no_show", entry: "raze" }] },
      { label: "Kai did not turn up", steps: [{ rpc: "mark_no_show", entry: "kai" }] },
    ]);
  });

  it("marks the artist on stage absent and calls the next one", () => {
    const list = absences(
      night({
        stages: [{ id: "au", categoryId: "aud", mode: "audition", position: 0, status: "live" }],
        battles: [],
        artists: {
          au: [
            { entryId: "t", name: "Tara", status: "on_stage" },
            { entryId: "s", name: "Sam", status: "waiting" },
          ],
        },
        live: { screen: "audition", battleId: null, categoryId: "aud", entryId: "t" },
      }),
    );
    expect(list).toEqual([
      {
        label: "Tara is absent",
        steps: [
          { rpc: "mark_absent", entry: "t" },
          { rpc: "call_next_audition", stage: "au" },
        ],
      },
    ]);
  });

  it("offers nothing when nobody is on stage or next", () => {
    expect(absences(night({ stages: [], battles: [], artists: {} }))).toEqual([]);
  });
});

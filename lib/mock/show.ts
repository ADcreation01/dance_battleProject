// Sample live battles, tournament flow and ranks. As in the prototype, Winter Clash is listed as
// upcoming but also has a mid-event sample here, so the live screens can be reviewed.

export type Side = "a" | "b" | "tie";

export type LiveBattle = {
  categoryId: string;
  stage: string;
  round: number;
  rounds: number;
  secondsLeft: number;
  turnSeconds: number;
  a: string;
  b: string;
  reveal: { round: number; votes: { judge: string; choice: Side }[]; summary: string };
  upNext: { label: string; title: string }[];
  /** Sample "You're up in N battles" note for a logged-in dancer. */
  yourTurn?: { inBattles: number; note: string };
};

export const liveBattles: Record<string, LiveBattle> = {
  "winter-clash": {
    categoryId: "wc-crew-5v5",
    stage: "Semi final",
    round: 2,
    rounds: 3,
    secondsLeft: 42,
    turnSeconds: 60,
    a: "Rhythm Republic",
    b: "Street Saints",
    reveal: {
      round: 1,
      votes: [
        { judge: "Kaizen", choice: "a" },
        { judge: "Lumen", choice: "b" },
        { judge: "Mira K.", choice: "a" },
      ],
      summary: "Rhythm Republic takes round 1 (2–1)",
    },
    upNext: [
      { label: "Semi final 2", title: "Groove Theory vs Ozone Crew" },
      { label: "1v1 · Top 8", title: "B-boy Raze vs B-girl Nova" },
    ],
    yourTurn: { inBattles: 2, note: "1v1 Breaking · vs Nova · side stage" },
  },
  "kochi-groove": {
    categoryId: "kgo-crew",
    stage: "Semi final",
    round: 2,
    rounds: 3,
    secondsLeft: 55,
    turnSeconds: 60,
    a: "Groove Theory",
    b: "Ozone Crew",
    reveal: {
      round: 1,
      votes: [
        { judge: "Mira K.", choice: "b" },
        { judge: "Zeke", choice: "b" },
        { judge: "Dev", choice: "tie" },
      ],
      summary: "Ozone Crew takes round 1 (2–0, one tie)",
    },
    upNext: [{ label: "Final", title: "Lost Souls vs winner of this battle" }],
  },
};

export type Stage = { label: string; note: string; state: "done" | "now" | "next" };

export type Match = {
  a: { name?: string; wins?: number };
  b: { name?: string; wins?: number };
  live?: boolean;
};

export type Flow = {
  stages: Stage[];
  champion: { note: string; name?: string };
  rounds?: { name: string; matches: Match[] }[];
};

const match = (a?: string, b?: string, winsA?: number, winsB?: number): Match => ({
  a: { name: a, wins: winsA },
  b: { name: b, wins: winsB },
});

export const flows: Record<string, Flow> = {
  "wc-1v1-breaking": {
    stages: [
      { label: "Registration", note: "64 dancers · paid and checked in", state: "done" },
      { label: "Prelims", note: "Top 16 went through", state: "done" },
      { label: "Top 16", note: "8 battles finished", state: "done" },
      { label: "Top 8", note: "Raze vs Nova is on now", state: "now" },
      { label: "Semi final", note: "6 dancers can still reach it", state: "next" },
      { label: "Final", note: "6 dancers can still reach it", state: "next" },
    ],
    champion: { note: "₹10,000 and the Winter Clash trophy" },
    rounds: [
      {
        name: "Top 8",
        matches: [
          match("Kid Flux", "Sly", 2, 0),
          match("Tempo", "Viper", 1, 2),
          { ...match("Raze", "Nova"), live: true },
          match("Blaze", "Echo"),
        ],
      },
      { name: "Semi", matches: [match("Kid Flux", "Viper"), match()] },
      { name: "Final", matches: [match()] },
    ],
  },
  "wc-crew-5v5": {
    stages: [
      { label: "Registration", note: "8 crews checked in", state: "done" },
      { label: "Top 8", note: "4 battles finished", state: "done" },
      { label: "Semi final", note: "Rhythm Republic vs Street Saints is on now", state: "now" },
      { label: "Final", note: "4 crews can still reach it", state: "next" },
    ],
    champion: { note: "Crew trophy" },
    rounds: [
      {
        name: "Semi",
        matches: [
          { ...match("Rhythm Republic", "Street Saints"), live: true },
          match("Groove Theory", "Ozone Crew"),
        ],
      },
      { name: "Final", matches: [match()] },
    ],
  },
  "wc-solo-stage": {
    stages: [
      { label: "Registration", note: "20 dancers checked in", state: "done" },
      { label: "Solo performances", note: "8 of 20 scored", state: "now" },
      { label: "Results", note: "Published after the last performance", state: "next" },
    ],
    champion: { note: "Solo Stage trophy" },
  },
  "kgo-crew": {
    stages: [
      { label: "Registration", note: "8 crews checked in", state: "done" },
      { label: "Top 8", note: "4 battles finished", state: "done" },
      { label: "Semi final", note: "Groove Theory vs Ozone Crew is on now", state: "now" },
      { label: "Final", note: "3 crews can still reach it", state: "next" },
    ],
    champion: { note: "Kochi Groove trophy" },
    rounds: [
      {
        name: "Semi",
        matches: [
          match("Lost Souls", "Fire Feet", 2, 1),
          { ...match("Groove Theory", "Ozone Crew"), live: true },
        ],
      },
      { name: "Final", matches: [match("Lost Souls")] },
    ],
  },
};

export type Standing = {
  name: string;
  city: string;
  score?: number;
  /** A shared place repeats (two entries can both be 1st). Defaults to the list position. */
  place?: number;
  /** One score per judge, shown only when the organizer publishes full sheets. */
  judgeScores?: number[];
};

export type Board = {
  /** "final" has placements; "so-far" is a ranking while the category is still running. */
  kind: "final" | "so-far";
  unit?: string;
  publish: "placements" | "totals" | "full";
  judges?: string[];
  rows: Standing[];
};

const rows = (list: [name: string, city: string, score?: number][]): Standing[] =>
  list.map(([name, city, score]) => ({ name, city, score }));

const placements = (list: [string, string][]): Board => ({
  kind: "final",
  publish: "placements",
  rows: rows(list),
});

export const boards: Record<string, Board> = {
  "wc-solo-stage": {
    kind: "so-far",
    unit: "points",
    publish: "totals",
    rows: rows([
      ["Anaya", "Bengaluru", 44.2],
      ["Mihika", "Mysuru", 42.6],
      ["Zeke", "Chennai", 41.8],
      ["Rohan", "Pune", 40.9],
      ["Isha", "Bengaluru", 40.1],
      ["Dev", "Mysuru", 39.4],
      ["Tara", "Bengaluru", 38.7],
      ["Kabir", "Hyderabad", 37.2],
    ]),
  },
  "wc-1v1-breaking": {
    kind: "so-far",
    unit: "rounds won",
    publish: "totals",
    rows: rows([
      ["Kid Flux", "Bengaluru", 9],
      ["Raze", "Bengaluru", 8],
      ["Viper", "Mumbai", 7],
      ["Nova", "Chennai", 7],
      ["Blaze", "Mumbai", 6],
      ["Echo", "Pune", 5],
      ["Sly", "Goa", 4],
      ["Tempo", "Delhi", 4],
    ]),
  },
  "wc-crew-5v5": {
    kind: "so-far",
    unit: "points",
    publish: "totals",
    rows: rows([
      ["Rhythm Republic", "Bengaluru", 12],
      ["Street Saints", "Chennai", 11],
      ["Groove Theory", "Kochi", 9],
      ["Ozone Crew", "Mumbai", 8],
      ["Lost Souls", "Pune", 6],
      ["Fire Feet", "Mumbai", 5],
    ]),
  },
  "cc2-1v1": placements([
    ["B-boy Raze", "Bengaluru"],
    ["Viper", "Mumbai"],
    ["Echo", "Pune"],
    ["Blaze", "Mumbai"],
  ]),
  "mj-1v1": placements([
    ["Kid Flux", "Bengaluru"],
    ["Nova", "Chennai"],
    ["B-boy Raze", "Bengaluru"],
    ["Sly", "Goa"],
  ]),
  "sk-crew": placements([
    ["Rhythm Republic", "Bengaluru"],
    ["Street Saints", "Chennai"],
    ["Urban Pulse", "Delhi"],
    ["Kru 47", "Goa"],
  ]),
  "fw-1v1": placements([
    ["Viper", "Mumbai"],
    ["Tempo", "Delhi"],
    ["Blaze", "Mumbai"],
  ]),
  "ss-solo": {
    kind: "final",
    unit: "points",
    publish: "full",
    judges: ["Kaizen", "Lumen", "Mira K."],
    rows: [
      { name: "Anaya", city: "Bengaluru", score: 45.1, judgeScores: [44, 45.5, 45.8] },
      { name: "Isha", city: "Bengaluru", score: 43.4, judgeScores: [43, 43.2, 44] },
      { name: "Mihika", city: "Mysuru", score: 41.9, judgeScores: [42, 41.7, 42] },
      { name: "Kabir", city: "Hyderabad", score: 39.0, judgeScores: [38.5, 39, 39.5] },
    ],
  },
  "dli-1v1": placements([
    ["Nova", "Chennai"],
    ["Zeke", "Chennai"],
    ["Rohan", "Pune"],
  ]),
};

/** The winner of a finished category. */
export const championOf = (categoryId: string) => {
  const board = boards[categoryId];
  return board?.kind === "final" ? board.rows[0] : undefined;
};

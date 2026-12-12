// EVT-2: choosing a format pre-fills the category. Every field stays editable.
import type { Format } from "@/lib/mock/data";

export type JudgingMethod = "vote" | "score" | "decision" | "none";

export type Template = {
  /** Dancers on stage for one entry: 1 for a solo, 5 for a 5v5 crew. */
  entrySize: number;
  /** Rounds per battle. Final rounds are set per stage by the organizer. */
  rounds: number;
  judges: number;
  method: JudgingMethod;
  criteria: string[];
  about: string;
};

export const methodLabels: Record<JudgingMethod, string> = {
  vote: "Judges vote each round",
  score: "Judges score each entry",
  decision: "Pass or fail, points or rank",
  none: "No judging",
};

export const templates: Record<Format, Template> = {
  "1v1": {
    entrySize: 1,
    rounds: 2,
    judges: 3,
    method: "vote",
    criteria: [],
    about: "Bracket, two rounds, three in the final",
  },
  "2v2": {
    entrySize: 2,
    rounds: 2,
    judges: 3,
    method: "vote",
    criteria: [],
    about: "Pairs in a bracket",
  },
  "3v3": {
    entrySize: 3,
    rounds: 2,
    judges: 3,
    method: "vote",
    criteria: [],
    about: "Teams of three in a bracket",
  },
  crew: {
    entrySize: 5,
    rounds: 3,
    judges: 3,
    method: "vote",
    criteria: [],
    about: "Crew battle with a roster check",
  },
  seven_to_smoke: {
    entrySize: 1,
    rounds: 1,
    judges: 3,
    method: "vote",
    criteria: [],
    about: "Eight entries, first to 7 wins",
  },
  timed_battle: {
    entrySize: 1,
    rounds: 1,
    judges: 3,
    method: "vote",
    criteria: [],
    about: "Total time and turns; vote opens at the end",
  },
  audition: {
    entrySize: 1,
    rounds: 1,
    judges: 3,
    method: "decision",
    criteria: [],
    about: "One by one for 1 or 3 minutes",
  },
  solo_stage: {
    entrySize: 1,
    rounds: 1,
    judges: 3,
    method: "score",
    criteria: ["Technique", "Musicality", "Expression", "Creativity", "Presentation"],
    about: "Five criteria out of 10, drop high and low",
  },
  group_choreo: {
    entrySize: 6,
    rounds: 1,
    judges: 3,
    method: "score",
    criteria: ["Choreography", "Formation", "Sync", "Energy", "Presentation"],
    about: "Group routine scored on five criteria",
  },
  workshop: {
    entrySize: 1,
    rounds: 0,
    judges: 0,
    method: "none",
    criteria: [],
    about: "A class with a seat limit",
  },
  audience: {
    entrySize: 1,
    rounds: 0,
    judges: 0,
    method: "none",
    criteria: [],
    about: "Tickets for people who watch",
  },
};

/** The formats offered in the wizard, in the order the PRD lists them. */
export const formatOrder: Format[] = [
  "1v1",
  "2v2",
  "3v3",
  "crew",
  "seven_to_smoke",
  "timed_battle",
  "audition",
  "solo_stage",
  "group_choreo",
  "workshop",
];

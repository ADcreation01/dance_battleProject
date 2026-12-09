// Sample Solo Stage scores for the results screen. Step 4 reads judge sheets from the database.
import type { Entry, Rules } from "@/lib/scoring/ranking";
import { soloCriteria } from "./judging";

export const resultsRules: Rules = {
  criteria: soloCriteria,
  dropHighLow: true,
  // Technique breaks a tie first, then Kaizen as head judge.
  tieBreakCriterion: 0,
  headJudge: "Kaizen",
};

const sheets = (k: number[], l: number[], m: number[], extra?: [string, number[]]) => [
  { judge: "Kaizen", values: k },
  { judge: "Lumen", values: l },
  { judge: "Mira K.", values: m },
  ...(extra ? [{ judge: extra[0], values: extra[1] }] : []),
];

/** Four judges, so the lowest and highest total are dropped for each entry. */
export const soloResultEntries: readonly Entry[] = [
  {
    id: "s1",
    name: "Anaya",
    penalty: 0,
    sheets: sheets([8, 7, 9, 6, 10], [8, 8, 8, 7, 9], [9, 8, 9, 8, 9], ["Guest", [6, 6, 7, 6, 7]]),
  },
  {
    id: "s2",
    name: "Mihika",
    penalty: 1,
    sheets: sheets([9, 8, 9, 9, 8], [9, 9, 8, 8, 9], [8, 9, 9, 9, 9], ["Guest", [7, 7, 8, 7, 7]]),
  },
  {
    id: "s3",
    name: "Zeke",
    penalty: 0,
    sheets: sheets([7, 7, 6, 7, 7], [8, 7, 7, 7, 8], [7, 8, 7, 7, 7], ["Guest", [9, 9, 9, 9, 9]]),
  },
  {
    id: "s4",
    name: "Rohan",
    penalty: 0,
    sheets: sheets([8, 8, 8, 8, 8], [8, 8, 8, 8, 8], [8, 8, 8, 8, 8], ["Guest", [8, 8, 8, 8, 8]]),
  },
  {
    id: "s5",
    name: "Tara",
    penalty: 0,
    sheets: sheets([8, 8, 8, 8, 8], [8, 8, 8, 8, 8], [8, 8, 8, 8, 8], ["Guest", [8, 8, 8, 8, 8]]),
  },
  {
    id: "s6",
    name: "Isha",
    penalty: 2,
    sheets: sheets([6, 6, 6, 6, 6], [7, 6, 6, 7, 6], [6, 7, 6, 6, 6], ["Guest", [5, 6, 5, 6, 5]]),
  },
];

export const penaltyNotes: Record<string, string> = {
  s2: "Overtime +0:06 (−1)",
  s6: "Prop left on stage (−2)",
};

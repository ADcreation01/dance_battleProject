// Sample data for the judge app. Step 4 reads the real battle, entry and artist from live_state.
import type { AuditionQueue } from "@/lib/battle/queue";
import type { Criterion } from "@/lib/scoring/total";

/** JDG-1: the 6-digit code the organizer shares. */
export const eventCodes: Record<string, string> = { "482915": "winter-clash" };

export const judgeEvent = {
  id: "winter-clash",
  name: "Winter Clash 2026",
  /** "Judge 2 of 3" */
  judgeNumber: 2,
  judgeCount: 3,
};

export type Side = { name: string; note: string };
export type Battle = { id: string; label: string; a: Side; b: Side; rounds: number };

export const battles: readonly Battle[] = [
  {
    id: "b3",
    label: "1v1 Breaking · Top 8 · Battle 3",
    a: { name: "Raze", note: "Rhythm Republic" },
    b: { name: "Nova", note: "Street Saints" },
    rounds: 3,
  },
  {
    id: "b4",
    label: "1v1 Breaking · Top 8 · Battle 4",
    a: { name: "Kid Flux", note: "Bengaluru" },
    b: { name: "Viper", note: "Mumbai" },
    rounds: 3,
  },
];

export const soloCriteria: readonly Criterion[] = [
  "Technique",
  "Musicality",
  "Expression",
  "Creativity",
  "Presentation",
].map((name) => ({ name, weight: 1, max: 10 }));

export type SoloEntry = { id: string; name: string; note: string; penalty?: string };

export const soloEntries: readonly SoloEntry[] = [
  { id: "s1", name: "Anaya", note: "Contemporary · 2:00 limit" },
  { id: "s2", name: "Mihika", note: "Contemporary · 2:00 limit", penalty: "Overtime +0:06 (−1)" },
  { id: "s3", name: "Zeke", note: "Hip-hop · 2:00 limit" },
  { id: "s4", name: "Rohan", note: "Hip-hop · 2:00 limit" },
];

export type Artist = { id: string; name: string; note: string; absent?: boolean };

export const artists: readonly Artist[] = [
  { id: "a1", name: "Tara", note: "Popping" },
  { id: "a2", name: "Sly", note: "Locking", absent: true },
  { id: "a3", name: "Isha", note: "Contemporary" },
  { id: "a4", name: "Tempo", note: "Hip-hop" },
  { id: "a5", name: "Dev", note: "Breaking" },
  { id: "a6", name: "Kabir", note: "Krump" },
];

export const auditionSeconds = 60;

/** Order and status when the audition opens: Tara is on stage, Sly did not turn up. */
export const auditionQueueSeed: AuditionQueue = {
  order: artists.map((a) => a.id),
  status: Object.fromEntries(
    artists.map((a, i) => [a.id, a.absent ? "absent" : i === 0 ? "stage" : "waiting"]),
  ),
};

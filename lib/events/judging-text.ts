// EVT-2: "how it is judged" in plain English. Built from the category's own settings, so what
// dancers read always matches what the judges do. The organizer can add their own note on top.
import type { Format } from "@/lib/mock/data";
import type { JudgingMethod } from "./templates";

export const JUDGING_NOTE_MAX = 500;

/** Winner prizes: 1st, 2nd and 3rd place, as free text such as "₹10,000" or "Trophy and a workshop pass". */
export const PRIZE_PLACES = ["1st place", "2nd place", "3rd place"] as const;
export const PRIZE_MAX = 60;

/** The prizes that were filled in, with their place, in order. */
export const prizeList = (prizes: readonly string[]) =>
  PRIZE_PLACES.flatMap((place, i) => {
    const prize = (prizes[i] ?? "").trim();
    return prize ? [{ place, prize }] : [];
  });

export type JudgingFacts = {
  format: Format;
  method: JudgingMethod;
  rounds: number;
  judges: number;
  criteria: readonly string[];
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Short sentences, one idea each, in the order a dancer would ask them. */
export function explainJudging({
  format,
  method,
  rounds,
  judges,
  criteria,
}: JudgingFacts): string[] {
  if (format === "audience") return [];
  if (method === "none" || format === "workshop") {
    return ["This category is not judged. There is no winner to pick."];
  }
  const panel =
    judges > 0
      ? `${plural(judges, "judge")} ${judges === 1 ? "sits" : "sit"} on the panel.`
      : "The organizer sets the panel before the event.";

  if (method === "vote") {
    const lines = [
      panel,
      `Each battle is ${plural(Math.max(rounds, 1), "round")}. After every round each judge votes for one side or calls a tie, and the votes are shown together.`,
      "The side that wins more than half the rounds goes through.",
      "If the rounds end level, extra rounds are played, and then the organizer picks the winner.",
    ];
    if (format === "seven_to_smoke") lines.push("Seven to smoke: first to 7 wins the round.");
    if (format === "timed_battle") lines.push("The vote opens when the total time ends.");
    return lines;
  }
  if (method === "score") {
    const names = criteria.length ? criteria.join(", ") : "the criteria the organizer sets";
    return [
      panel,
      `Every judge scores each entry out of 10 on: ${names}.`,
      judges >= 3
        ? "The highest and the lowest judge score are dropped, then the rest are averaged."
        : "The judges' scores are averaged.",
      "Penalties for going over time, props or falls are taken off the total.",
      "Ties are settled by the first criterion, then by the head judge. Entries still level share the place.",
    ];
  }
  return [
    panel,
    "Each entry is seen on its own. Every judge marks pass or fail, and may give points or a rank.",
    "The majority decides pass or fail. The head judge breaks a split.",
    "Points and ranks are averaged to put the passing entries in order.",
  ];
}

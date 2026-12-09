// BAT-3, BAT-7: how the control screen reads the judges' votes and the timed-battle clock.

export type Vote = "a" | "b" | "tie";
export type RoundResult = "a" | "b" | "tie";

/**
 * The winner of a round by majority. A tie between sides, or more tie votes than any side,
 * means no winner and an extension round.
 */
export function tallyRound(votes: readonly Vote[]): RoundResult {
  const a = votes.filter((v) => v === "a").length;
  const b = votes.filter((v) => v === "b").length;
  const tie = votes.length - a - b;
  if (tie > a && tie > b) return "tie";
  if (a === b) return "tie";
  return a > b ? "a" : "b";
}

/** First to win more than half of the rounds. Tied rounds win nothing. */
export function battleWinner(results: readonly RoundResult[], rounds: number): "a" | "b" | null {
  const need = Math.floor(rounds / 2) + 1;
  if (results.filter((r) => r === "a").length >= need) return "a";
  if (results.filter((r) => r === "b").length >= need) return "b";
  return null;
}

/** Whose turn it is in a timed battle and how long until the switch. */
export function turnAt(elapsedSeconds: number, turnSeconds: number) {
  const slot = Math.floor(Math.max(0, elapsedSeconds) / turnSeconds);
  return {
    side: slot % 2 === 0 ? ("a" as const) : ("b" as const),
    secondsToSwitch: turnSeconds - (Math.max(0, elapsedSeconds) % turnSeconds),
    slot,
  };
}

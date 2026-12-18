// LIVE-3: the bracket and the champion for the projector, built from public rows only (battles,
// the rounds each battle closed, entry names). Free of Supabase so it can be tested.
import { bracketRounds, type FlowBattleRow, type FlowRoundRow } from "@/lib/data/flow-rows";

export type ChampMatch = { a: string; b: string; winsA: number; winsB: number };
export type ChampRound = { name: string; matches: readonly ChampMatch[] };
export type ChampionData = {
  /** "1v1 Breaking · Final result", or "· Bracket" while the final is not decided. */
  title: string;
  /** Rounds in the order they are fought. Only the last four fit on the screen. */
  rounds: readonly ChampRound[];
  champion: {
    name: string;
    line: string;
    facts: readonly { value: string; label: string }[];
  } | null;
};

export type EntryLabel = { name: string; note: string };

/** The projector is 1920 wide: four columns of matches fit beside the champion. */
export const MAX_ROUNDS_SHOWN = 4;

export function toChampionData(input: {
  category: string;
  /** Number of entries the bracket was seeded with (4, 8, 16 or 32). */
  size: number;
  battles: readonly FlowBattleRow[];
  rounds: readonly FlowRoundRow[];
  entries: ReadonlyMap<string, EntryLabel>;
  /** First prize as the organizer wrote it, if any. */
  prize: string | null;
}): ChampionData {
  const names = new Map([...input.entries].map(([id, e]) => [id, e.name]));
  const rounds = bracketRounds(input.size, input.battles, input.rounds, names)
    .map((round) => ({
      name: round.name,
      matches: round.matches.map((m) => ({
        a: m.a.name ?? "TBD",
        b: m.b.name ?? "TBD",
        winsA: m.a.wins ?? 0,
        winsB: m.b.wins ?? 0,
      })),
    }))
    .slice(-MAX_ROUNDS_SHOWN);

  const final = input.battles.find((b) => b.slot === input.size - 2);
  const winnerId = final?.status === "decided" ? final.winner : null;
  const label = winnerId ? input.entries.get(winnerId) : undefined;
  if (!final || !winnerId || !label) {
    return { title: `${input.category} · Bracket`, rounds, champion: null };
  }

  const sideOf = (b: FlowBattleRow) => (b.entry_a === winnerId ? "a" : "b");
  const won = (b: FlowBattleRow, side: "a" | "b") =>
    input.rounds.filter((r) => r.battle_id === b.id && r.result === side).length;
  const mine = sideOf(final);
  const theirs = mine === "a" ? "b" : "a";
  const opponentId = mine === "a" ? final.entry_b : final.entry_a;
  const opponent = opponentId ? input.entries.get(opponentId)?.name : undefined;
  const facts: { value: string; label: string }[] = [];
  const [w, l] = [won(final, mine), won(final, theirs)];
  if (w + l > 0)
    facts.push({ value: `${w}–${l}`, label: `Final${opponent ? ` vs ${opponent}` : ""}` });
  if (input.prize) facts.push({ value: input.prize, label: "Prize" });
  const roundsWon = input.battles
    .filter((b) => b.entry_a === winnerId || b.entry_b === winnerId)
    .reduce((sum, b) => sum + won(b, sideOf(b)), 0);
  if (roundsWon > 0) facts.push({ value: String(roundsWon), label: "Rounds won" });

  return {
    title: `${input.category} · Final result`,
    rounds,
    champion: { name: label.name, line: label.note, facts },
  };
}

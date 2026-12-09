// The tournament flow of a category (SHR-3), built from public rows: its stages, the battles of its
// brackets and the rounds each battle has closed. Free of Supabase so it can be tested.
import { stageLabel } from "./judge-rows";
import type { Flow, Match, Stage } from "@/lib/mock/show";

export type FlowStageRow = {
  id: string;
  kind: string;
  size: number | null;
  position: number;
  status: string;
};
export type FlowBattleRow = {
  id: string;
  stage_id: string;
  slot: number;
  entry_a: string | null;
  entry_b: string | null;
  status: string;
  winner: string | null;
};
export type FlowRoundRow = { battle_id: string; result: string };

export type FlowInput = {
  /** Places taken, places in total and when registration closes. */
  taken: number;
  capacity: number;
  closesAt: string;
  /** "dd Mon" for the registration note, formatted by the caller. */
  closesLabel: string;
  now: number;
  stages: readonly FlowStageRow[];
  battles: readonly FlowBattleRow[];
  rounds: readonly FlowRoundRow[];
  names: ReadonlyMap<string, string>;
};

/** Knockout rounds from a bracket's battles: the first half are round one, then half of those, and so on. */
export function bracketRounds(
  size: number,
  battles: readonly FlowBattleRow[],
  rounds: readonly FlowRoundRow[],
  names: ReadonlyMap<string, string>,
): NonNullable<Flow["rounds"]> {
  const bySlot = new Map(battles.map((b) => [b.slot, b]));
  const wins = (battleId: string, side: "a" | "b") =>
    rounds.filter((r) => r.battle_id === battleId && r.result === side).length;
  const out: NonNullable<Flow["rounds"]> = [];
  let start = 0;
  for (let count = size / 2; count >= 1; count /= 2) {
    const matches: Match[] = [];
    for (let slot = start; slot < start + count; slot++) {
      const b = bySlot.get(slot);
      const started = !!b && b.status !== "pending";
      matches.push({
        a: {
          name: b?.entry_a ? names.get(b.entry_a) : undefined,
          wins: started ? wins(b.id, "a") : undefined,
        },
        b: {
          name: b?.entry_b ? names.get(b.entry_b) : undefined,
          wins: started ? wins(b.id, "b") : undefined,
        },
        live: b?.status === "live",
      });
    }
    out.push({
      name: count === 1 ? "Final" : count === 2 ? "Semi" : `Top ${count * 2}`,
      matches,
    });
    start += count;
  }
  return out;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function toFlow(input: FlowInput): Flow {
  const stages = [...input.stages].sort((a, b) => a.position - b.position);
  const started = stages.some((s) => s.status !== "pending");
  const registrationOpen = !started && Date.parse(input.closesAt) > input.now;

  const path: Stage[] = [
    {
      label: "Registration",
      note: registrationOpen
        ? `${input.taken} of ${input.capacity} places taken · closes ${input.closesLabel}`
        : plural(input.taken, "entry").replace("entrys", "entries"),
      state: registrationOpen ? "now" : "done",
    },
  ];

  let rounds: Flow["rounds"];
  let champion: Flow["champion"] = { note: "Decided on the day" };
  // The first stage that is not finished is the one running now, even if the host has not opened it yet.
  const firstOpen = stages.find((s) => s.status !== "done");
  for (const stage of stages) {
    const battles = input.battles.filter((b) => b.stage_id === stage.id);
    const state: Stage["state"] =
      stage.status === "done"
        ? "done"
        : stage.status === "live" || (stage === firstOpen && started && !registrationOpen)
          ? "now"
          : "next";
    let note = state === "done" ? "Finished" : state === "now" ? "On now" : "Coming up";
    if (stage.kind === "bracket" && battles.length > 0) {
      const decided = battles.filter((b) => b.status === "decided").length;
      const live = battles.find((b) => b.status === "live");
      note = live
        ? `${names(live, input.names)} is on now`
        : `${decided} of ${battles.length} battles finished`;
      const size = stage.size ?? battles.length + 1;
      rounds = bracketRounds(size, battles, input.rounds, input.names);
      const final = battles.find((b) => b.slot === size - 2);
      if (final?.status === "decided" && final.winner) {
        champion = { note: "Champion", name: input.names.get(final.winner) };
      }
    }
    path.push({ label: stageLabel(stage.kind, stage.size), note, state });
  }
  return { stages: path, champion, rounds };
}

const names = (b: FlowBattleRow, byId: ReadonlyMap<string, string>) =>
  `${b.entry_a ? (byId.get(b.entry_a) ?? "TBD") : "TBD"} vs ${b.entry_b ? (byId.get(b.entry_b) ?? "TBD") : "TBD"}`;

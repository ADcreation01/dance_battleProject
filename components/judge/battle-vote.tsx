"use client";

import { Check, Equal } from "lucide-react";
import { useState } from "react";
import { UndoBar } from "@/components/ui/undo-bar";
import type { Battle } from "@/lib/mock/judging";
import type { Outbox } from "@/lib/offline/outbox";
import { cn } from "@/lib/utils";
import { SideButton } from "./side-button";

export type Choice = "a" | "b" | "tie";
type Ballot = { choice: Choice; clientId: string; locked: boolean };

const word = (battle: Battle, choice: Choice) =>
  choice === "tie" ? "Tie" : choice === "a" ? battle.a.name : battle.b.name;

/**
 * JDG-3: one tap on the left or right half, or on Tie. The vote is in the outbox before the tap
 * finishes; nothing waits for the network. A 3 second undo bar replaces any confirm dialog.
 */
export function BattleVote({
  battle,
  round,
  rounds,
  outbox,
}: {
  battle: Battle;
  round: number;
  rounds: number;
  outbox: Outbox;
}) {
  // Kept here, keyed by battle and round, so a returning round shows what was voted.
  const [ballots, setBallots] = useState<Record<string, Ballot>>({});
  const key = `${battle.id}:${round}`;
  const ballot = ballots[key];

  function vote(choice: Choice) {
    navigator.vibrate?.(15);
    const item = outbox.enqueue("vote", { battleId: battle.id, round, choice });
    setBallots((current) => ({
      ...current,
      [key]: { choice, clientId: item.clientId, locked: false },
    }));
  }

  function undo() {
    if (ballot) outbox.undo(ballot.clientId);
    setBallots((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  const lock = () =>
    setBallots((current) => ({ ...current, [key]: { ...current[key]!, locked: true } }));

  const finished = round >= rounds && ballot?.locked;
  if (finished) {
    const mine = Array.from({ length: rounds }, (_, i) => ballots[`${battle.id}:${i + 1}`]?.choice);
    const a = mine.filter((c) => c === "a").length;
    const b = mine.filter((c) => c === "b").length;
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <Check aria-hidden className="text-success size-14" />
        <h2 className="display-title text-5xl">Your votes are in</h2>
        <p className="display-title flex items-center gap-4 text-4xl">
          <span className="text-side-a">
            {battle.a.name} {a}
          </span>
          <span className="text-muted">–</span>
          <span className="text-side-b">
            {b} {battle.b.name}
          </span>
        </p>
        <p className="text-muted text-[13px]">
          {mine
            .map((choice, i) => `Round ${i + 1}: ${choice ? word(battle, choice) : "no vote"}`)
            .join(" · ")}
        </p>
        <p className="text-muted text-xs">
          The organizer shows all judges together on the screens.
        </p>
      </div>
    );
  }

  const chosen = ballot?.choice;
  const open = !ballot;
  const stateOf = (side: Choice) => (!chosen ? "open" : chosen === side ? "chosen" : "other");

  return (
    <div className="flex flex-1 flex-col gap-3">
      <p className="flex items-center justify-between text-[13px] font-semibold">
        <span>
          Round {round} of {rounds}
        </span>
        <span aria-hidden className="flex gap-1.5">
          {Array.from({ length: rounds }, (_, i) => (
            <i
              key={i}
              className={cn(
                "size-2.5 rounded-full border",
                i < round ? "bg-accent border-accent" : "",
              )}
            />
          ))}
        </span>
      </p>

      <div className="grid flex-1 grid-cols-2 gap-2.5">
        <SideButton
          side={battle.a}
          tone="a"
          state={stateOf("a")}
          disabled={!open}
          onVote={() => vote("a")}
        />
        <SideButton
          side={battle.b}
          tone="b"
          state={stateOf("b")}
          disabled={!open}
          onVote={() => vote("b")}
        />
      </div>

      {ballot?.locked ? (
        <p
          role="status"
          className="text-muted rounded-control bg-surface min-h-16 border p-3 text-center text-[13px]"
        >
          Locked: <b className="text-foreground">{word(battle, ballot.choice)}</b>. Waiting for the
          other judges. Votes show together.
        </p>
      ) : (
        <button
          type="button"
          onClick={() => vote("tie")}
          disabled={!open}
          aria-pressed={chosen === "tie"}
          className={cn(
            "rounded-control bg-surface-raised flex h-16 touch-manipulation items-center justify-center gap-2 border-2 text-lg font-bold tracking-wider",
            "transition-transform duration-75 enabled:active:scale-[0.98]",
            chosen === "tie" && "border-primary bg-primary-deep",
            chosen && chosen !== "tie" && "opacity-35",
          )}
        >
          <Equal aria-hidden className="size-5.5" />
          {chosen === "tie" ? "TIE · YOUR VOTE" : "TIE"}
        </button>
      )}

      {ballot && !ballot.locked && (
        <UndoBar
          placement="bottom"
          message={`${chosen === "tie" ? "Tie" : "Vote"} saved: ${word(battle, ballot.choice)}`}
          onUndo={undo}
          onDone={lock}
        />
      )}
    </div>
  );
}

import { Check } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { Side } from "@/lib/mock/judging";
import { cn } from "@/lib/utils";

/** One half of the vote screen. The whole half is the button. */
export function SideButton({
  side,
  tone,
  state,
  disabled,
  onVote,
}: {
  side: Side;
  tone: "a" | "b";
  state: "open" | "chosen" | "other";
  disabled: boolean;
  onVote: () => void;
}) {
  const a = tone === "a";
  return (
    <button
      type="button"
      onClick={onVote}
      disabled={disabled}
      aria-pressed={state === "chosen"}
      className={cn(
        "rounded-card flex min-h-64 touch-manipulation flex-col items-center justify-center gap-3 border-2 px-2 py-6 text-center",
        "transition-[transform,opacity] duration-75 enabled:active:scale-[0.98]",
        a
          ? "border-side-a from-primary-deep/60 to-surface"
          : "border-side-b from-secondary-deep/60 to-surface",
        "bg-linear-to-b",
        state === "chosen" && (a ? "bg-primary-deep" : "bg-secondary-deep"),
        state === "other" && "opacity-35",
      )}
    >
      <Avatar name={side.name} size="xl" ring={a ? "a" : "b"} />
      <span className={cn("display-title text-3xl", a ? "text-side-a" : "text-side-b")}>
        {side.name}
      </span>
      <span className="text-muted text-xs">{side.note}</span>
      <span className="mt-auto flex min-h-6 items-center gap-1 text-[11px] font-bold tracking-wider">
        {state === "chosen" ? (
          <>
            <Check aria-hidden className="size-3.5" />
            YOUR VOTE
          </>
        ) : state === "open" ? (
          <span className="text-muted">TAP TO VOTE</span>
        ) : null}
      </span>
    </button>
  );
}

import { Avatar } from "@/components/ui/avatar";
import { BigRing } from "./big-ring";
import { ScreenHeader } from "./screen-frame";
import { turnAt } from "@/lib/battle/run";
import type { Battle } from "@/lib/mock/judging";
import { cn } from "@/lib/utils";

/**
 * BAT-7: total clock in the middle, whose turn it is lit up, and "VOTE NOW" when the clock ends.
 * Both the turn and the clock come from the same end time the host set.
 */
export function TimedView({
  eventName,
  battle,
  left,
  total,
  turnSeconds,
  paused,
}: {
  eventName: string;
  battle: Battle;
  /** Null until the host starts the clock. */
  left: number | null;
  total: number;
  turnSeconds: number;
  paused: boolean;
}) {
  const over = left === 0;
  const { side, secondsToSwitch } = turnAt(left === null ? 0 : total - left, turnSeconds);
  const active = left !== null && !over ? side : null;
  const dancer = (who: "a" | "b") => {
    const name = battle[who].name;
    return (
      <div
        className={cn(
          "absolute top-[300px] flex flex-col items-center gap-6 transition-opacity duration-300",
          who === "a" ? "left-[140px]" : "right-[140px]",
          active && active !== who && "opacity-40",
        )}
      >
        <div
          className={cn(
            "rounded-full border-[12px] p-1",
            who === "a" ? "border-side-a" : "border-side-b",
            active === who && "shadow-[0_0_80px_var(--accent)]",
          )}
        >
          <Avatar name={name} ring="none" size="xl" />
        </div>
        <p className="display-title text-[130px] leading-none">{name}</p>
        {active === who && (
          <p className="display-name bg-foreground text-background rounded-full px-8 py-2 text-[34px] tracking-[0.12em]">
            YOUR TURN
          </p>
        )}
      </div>
    );
  };
  return (
    <div className="relative h-full w-full">
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 w-1/2"
        style={{
          background:
            "radial-gradient(900px 700px at 0% 50%, color-mix(in srgb, var(--side-a) 38%, transparent), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 w-1/2"
        style={{
          background:
            "radial-gradient(900px 700px at 100% 50%, color-mix(in srgb, var(--side-b) 30%, transparent), transparent 70%)",
        }}
      />
      <ScreenHeader
        eventName={eventName}
        subtitle={`TIMED BATTLE · ${Math.round((total / 60) * 10) / 10} MIN · TURNS EVERY ${turnSeconds} S`}
      />
      {dancer("a")}
      {dancer("b")}
      <div className="absolute top-[260px] left-1/2 flex -translate-x-1/2 flex-col items-center gap-6">
        {over ? (
          <p
            role="status"
            className="display-title bg-primary text-primary-foreground reveal-pop rounded-3xl px-14 py-10 text-[120px]"
          >
            VOTE NOW
          </p>
        ) : (
          <>
            <BigRing left={left ?? total} total={total} size={380} />
            {left === null && (
              <p className="text-muted text-[32px]">Waiting for the host to start the clock</p>
            )}
            {paused && (
              <p role="status" className="text-warning display-name text-[40px] tracking-[0.1em]">
                PAUSED
              </p>
            )}
            {active && !paused && (
              <p className="display-name text-muted text-[30px] tracking-[0.1em]">
                SWITCH IN {secondsToSwitch}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

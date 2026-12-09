"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const places = { tabs: "bottom-24", bottom: "bottom-3", top: "top-3" };

/**
 * Instead of a confirm dialog: the action has happened, and this bar offers to take it back for a
 * few seconds. The parent clears the message in `onDone`.
 */
export function UndoBar({
  message,
  onUndo,
  onDone,
  seconds = 3,
  placement = "tabs",
}: {
  message: string;
  onUndo: () => void;
  onDone: () => void;
  seconds?: number;
  /** Above a bottom tab bar, at the very bottom, or at the top of the screen. */
  placement?: keyof typeof places;
}) {
  // The latest callback, without restarting the countdown every time the parent redraws.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), seconds * 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return (
    <div
      role="status"
      className={cn(
        "bg-foreground text-background fixed inset-x-4 z-50 mx-auto flex max-w-md items-center gap-3 overflow-hidden rounded-xl pl-4",
        places[placement],
      )}
    >
      <p className="flex-1 py-3 text-[13px] font-semibold">{message}</p>
      <button
        type="button"
        onClick={onUndo}
        className="text-primary min-h-11 min-w-16 px-4 text-[13px] font-bold"
      >
        Undo
      </button>
      <span
        aria-hidden
        style={{ animationDuration: `${seconds}s` }}
        className="bg-primary absolute bottom-0 left-0 h-0.5 w-full origin-left animate-[shrink_linear_forwards] motion-reduce:hidden"
      />
    </div>
  );
}

"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

const KEY = "bk-motion";
const listeners = new Set<() => void>();
let choice: boolean | null = null;

/** Remembered on this phone. Private windows may block storage, so every access is guarded. */
function isPaused() {
  if (choice === null) {
    try {
      choice = localStorage.getItem(KEY) === "paused";
    } catch {
      choice = false;
    }
  }
  return choice;
}

function setPaused(paused: boolean) {
  choice = paused;
  try {
    localStorage.setItem(KEY, paused ? "paused" : "on");
  } catch {
    // The choice still holds until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stops the moving background. Anything that moves for over 5 seconds needs this (WCAG 2.2.2). */
export function MotionToggle() {
  const paused = useSyncExternalStore(subscribe, isPaused, () => false);

  useEffect(() => {
    document.documentElement.dataset.motion = paused ? "paused" : "on";
  }, [paused]);

  const Icon = paused ? Play : Pause;
  return (
    <button
      type="button"
      onClick={() => setPaused(!paused)}
      aria-label={paused ? "Play background motion" : "Pause background motion"}
      className="text-muted hover:text-foreground flex size-11 shrink-0 items-center justify-center motion-reduce:hidden"
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

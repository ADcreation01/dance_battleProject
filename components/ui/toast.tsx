"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

let message = "";
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function publish(next: string) {
  message = next;
  listeners.forEach((listener) => listener());
}

/** Short confirmation, for example "Copied". Errors that need action belong on the screen. */
export function toast(text: string) {
  clearTimeout(timer);
  publish(text);
  timer = setTimeout(() => publish(""), 2500);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function Toaster() {
  const text = useSyncExternalStore(
    subscribe,
    () => message,
    () => "",
  );
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-4"
    >
      <p
        className={cn(
          "bg-foreground text-background max-w-sm rounded-xl px-4 py-3 text-[13px] font-semibold transition-opacity",
          text ? "opacity-100" : "opacity-0",
        )}
      >
        {text}
      </p>
    </div>
  );
}

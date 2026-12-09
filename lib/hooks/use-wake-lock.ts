"use client";

import { useEffect } from "react";

/** JDG-8: keeps the screen on while this is mounted. Quietly does nothing where it is unsupported. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let active = true;

    async function request() {
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (!next) return;
        if (active) lock = next;
        else void next.release();
      } catch {
        // Refused, for example on low battery. The judge can still work.
      }
    }

    void request();
    // The lock is released whenever the tab is hidden, so ask again when it returns.
    const onVisible = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);
}

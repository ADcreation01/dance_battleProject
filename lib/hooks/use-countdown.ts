"use client";

import { useEffect, useState } from "react";

/**
 * Whole seconds left until `endsAt` (epoch ms). Every screen counts from the same end time, so
 * they agree without being sent a tick. Null when there is no clock running.
 */
export function useCountdown(endsAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt === null ? null : Math.max(0, Math.ceil((endsAt - now) / 1000));
}

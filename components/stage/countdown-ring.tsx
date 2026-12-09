"use client";

import { useEffect, useState } from "react";
import { formatClock } from "@/lib/format";

const R = 44;
const LENGTH = 2 * Math.PI * R;

/** The ring and the time in it, for a timer that something else counts. */
export function RingFace({
  left,
  total,
  className,
}: {
  left: number;
  total: number;
  className?: string;
}) {
  return (
    <div role="timer" aria-label="Time left" className={className ?? "relative size-24 shrink-0"}>
      <svg aria-hidden viewBox="0 0 96 96" className="size-full -rotate-90">
        <circle cx="48" cy="48" r={R} fill="none" strokeWidth="7" className="stroke-border" />
        <circle
          cx="48"
          cy="48"
          r={R}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - Math.min(1, left / total))}
          className="stroke-accent"
        />
      </svg>
      <span className="display-name absolute inset-0 grid place-items-center text-2xl">
        {formatClock(left)}
      </span>
    </div>
  );
}

/** Turn timer. In step 4 it counts from the end time the host sets, not from a fixed number. */
export function CountdownRing({ seconds, total }: { seconds: number; total: number }) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    const endsAt = Date.now() + seconds * 1000;
    const timer = setInterval(() => {
      const next = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setLeft(next);
      if (next === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [seconds]);

  return <RingFace left={left} total={total} />;
}

import type { CSSProperties } from "react";

// Fixed values, not random ones, so the server and the browser draw the same lights.
// A negative delay starts a light part of the way up, so the screen is never empty.
const motes = [
  { left: 6, size: 3, seconds: 19, delay: -4, drift: 30, tone: "bg-accent" },
  { left: 15, size: 2, seconds: 26, delay: -17, drift: -20, tone: "bg-foreground" },
  { left: 23, size: 4, seconds: 23, delay: -9, drift: 45, tone: "bg-secondary" },
  { left: 34, size: 2, seconds: 21, delay: -14, drift: -35, tone: "bg-accent" },
  { left: 42, size: 3, seconds: 29, delay: -2, drift: 25, tone: "bg-foreground" },
  { left: 51, size: 2, seconds: 18, delay: -11, drift: -25, tone: "bg-secondary" },
  { left: 60, size: 4, seconds: 27, delay: -21, drift: 35, tone: "bg-accent" },
  { left: 68, size: 2, seconds: 22, delay: -6, drift: -40, tone: "bg-foreground" },
  { left: 77, size: 3, seconds: 20, delay: -16, drift: 20, tone: "bg-secondary" },
  { left: 86, size: 2, seconds: 25, delay: -1, drift: -30, tone: "bg-accent" },
  { left: 93, size: 3, seconds: 24, delay: -13, drift: -45, tone: "bg-foreground" },
];

/**
 * Slow coloured light and a few rising motes behind the public pages. Decoration only.
 * `MotionToggle` pauses it, and reduced motion keeps it still.
 */
export function LiveBackdrop() {
  return (
    <div
      aria-hidden
      className="live-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
    >
      <span className="glow-a" />
      <span className="glow-b" />
      <span className="glow-c" />
      {motes.map((mote) => (
        <span
          key={mote.left}
          className={`mote ${mote.tone}`}
          style={
            {
              left: `${mote.left}%`,
              width: mote.size,
              height: mote.size,
              animationDuration: `${mote.seconds}s`,
              animationDelay: `${mote.delay}s`,
              "--drift": `${mote.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

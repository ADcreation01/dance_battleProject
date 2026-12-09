import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The clock ring for the projector. Turns red for the last 10 seconds. */
export function BigRing({
  left,
  total,
  size,
  label,
  showTime = true,
  className,
}: {
  left: number;
  total: number;
  size: number;
  /** Small word above the time, such as VS. */
  label?: string;
  /** False for a battle with no round clock: the ring stays full and shows only the label. */
  showTime?: boolean;
  className?: string;
}) {
  const stroke = Math.round(size / 24);
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const urgent = left <= 10;
  return (
    <div
      role={showTime ? "timer" : undefined}
      aria-label={showTime ? "Time left" : undefined}
      className={cn("relative grid place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg aria-hidden width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-foreground/15"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(1, Math.max(0, left / total)))}
          className={urgent ? "stroke-danger" : "stroke-accent"}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {label && (
          <small
            className="display-title text-muted"
            style={{ fontSize: showTime ? size / 7 : size / 3.1 }}
          >
            {label}
          </small>
        )}
        {showTime && (
          <b
            className={cn("display-title", urgent && "text-danger")}
            style={{ fontSize: size / 3.1 }}
          >
            {formatClock(left)}
          </b>
        )}
      </div>
    </div>
  );
}

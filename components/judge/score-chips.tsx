import { cn } from "@/lib/utils";

/** 1 to 10 in two rows of five, so each chip is a full-size tap target. */
export function ScoreChips({
  label,
  value,
  max = 10,
  disabled,
  onPick,
}: {
  label: string;
  value: number | null;
  max?: number;
  disabled?: boolean;
  onPick: (value: number) => void;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 flex w-full items-center justify-between text-[13px] font-semibold">
        {label}
        <span className="text-muted font-mono text-xs">
          {value ?? "–"} / {max}
        </span>
      </legend>
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`${label} ${n}`}
            onClick={() => onPick(n)}
            className={cn(
              "bg-surface-raised h-12 touch-manipulation rounded-xl border text-base font-bold transition-transform duration-75 active:scale-95",
              value === n && "border-primary bg-primary text-primary-foreground",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

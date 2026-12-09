import { cn } from "@/lib/utils";

/** A filter or choice pill. */
export function Chip({
  selected = false,
  className,
  ...props
}: { selected?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium whitespace-nowrap",
        selected ? "border-primary bg-primary text-primary-foreground" : "bg-surface-raised",
        className,
      )}
      {...props}
    />
  );
}

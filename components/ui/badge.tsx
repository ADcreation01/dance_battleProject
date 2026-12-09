import { cn } from "@/lib/utils";

export function LiveBadge() {
  return (
    <span className="bg-danger text-danger-foreground inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap">
      <span aria-hidden className="bg-danger-foreground size-1.5 animate-pulse rounded-full" />
      LIVE
    </span>
  );
}

const tones = {
  neutral: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  gold: "text-gold",
};

export function Pill({
  tone = "neutral",
  dot,
  children,
}: {
  tone?: keyof typeof tones;
  dot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "bg-surface-raised inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] whitespace-nowrap",
        tones[tone],
      )}
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

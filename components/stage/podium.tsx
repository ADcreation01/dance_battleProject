import { Crown } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { Standing } from "@/lib/mock/show";
import { cn } from "@/lib/utils";

// Screen readers hear 1st, 2nd, 3rd; the eye sees 2nd, 1st, 3rd.
const places = [
  { order: "order-2", block: "h-28 border-gold/50 bg-gold/15 text-gold", ring: "gold" },
  { order: "order-1", block: "h-20 bg-surface-raised text-muted", ring: "none" },
  { order: "order-3", block: "h-16 bg-secondary-deep text-side-b", ring: "b" },
] as const;

export function Podium({ rows, unit }: { rows: Standing[]; unit?: string }) {
  return (
    <ol className="grid grid-cols-3 items-end gap-1.5">
      {rows.slice(0, 3).map((row, index) => {
        const place = places[index]!;
        return (
          <li key={row.name} className={cn("flex min-w-0 flex-col items-center", place.order)}>
            {index === 0 && <Crown aria-hidden className="text-gold mb-1 size-6" />}
            <Avatar name={row.name} ring={place.ring} size={index === 0 ? "lg" : "md"} />
            <span className="mt-1.5 max-w-full truncate text-[13px] font-semibold">{row.name}</span>
            <span className="text-muted text-xs">
              {row.score !== undefined ? `${row.score} ${unit ?? ""}` : row.city}
            </span>
            <span
              className={cn(
                "display-title mt-2 grid w-full place-items-center rounded-t-xl border border-b-0 text-4xl",
                place.block,
              )}
            >
              {row.place ?? index + 1}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

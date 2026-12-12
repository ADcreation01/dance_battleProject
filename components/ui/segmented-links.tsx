import Link from "next/link";
import { cn } from "@/lib/utils";

/** Tabs that are real pages, such as Battle, Flow and Ranks. */
export function SegmentedLinks({
  label,
  items,
  current,
}: {
  label: string;
  items: { href: string; label: string }[];
  current: string;
}) {
  return (
    <nav aria-label={label} className="bg-surface-raised flex gap-1 rounded-full border p-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.href === current ? "page" : undefined}
          className={cn(
            "grid h-11 flex-1 place-items-center rounded-full text-[13px] font-semibold whitespace-nowrap",
            item.href === current ? "bg-primary text-primary-foreground" : "text-muted",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

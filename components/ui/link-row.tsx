import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** A tappable list row: something on the left, two lines of text, a chevron. */
export function LinkRow({
  href,
  leading,
  title,
  note,
  className,
}: {
  href: string;
  leading?: React.ReactNode;
  title: string;
  note?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "bg-surface card-lift flex min-h-16 items-center gap-3 rounded-3xl border px-4 py-3",
        className,
      )}
    >
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {note && <span className="text-muted block text-xs">{note}</span>}
      </span>
      <ChevronRight aria-hidden className="text-muted size-4.5 shrink-0" />
    </Link>
  );
}

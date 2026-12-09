import Link from "next/link";
import { categoriesOf } from "@/lib/mock/data";
import { cn } from "@/lib/utils";

/** Switch between the categories of one event on the flow and ranks pages. */
export function CategoryChips({
  eventId,
  current,
  view,
  list: given,
}: {
  eventId: string;
  current: string;
  view: "flow" | "leaderboard";
  /** The event's categories, when the page has them from the database. Sample data otherwise. */
  list?: readonly { id: string; name: string }[];
}) {
  const list = given ?? categoriesOf(eventId);
  if (list.length < 2) return null;
  return (
    <nav
      aria-label="Category"
      className="-mx-4.5 flex gap-2 overflow-x-auto px-4.5 [scrollbar-width:none]"
    >
      {list.map((category) => (
        <Link
          key={category.id}
          href={`/${view}/${category.id}`}
          aria-current={category.id === current ? "page" : undefined}
          className={cn(
            "inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-[13px] font-medium whitespace-nowrap",
            category.id === current
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-surface-raised",
          )}
        >
          {category.name}
        </Link>
      ))}
    </nav>
  );
}

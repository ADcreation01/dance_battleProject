import { SegmentedLinks } from "@/components/ui/segmented-links";
import { categories } from "@/lib/mock/data";

/** Battle, Flow and Ranks for one event. Flow and Ranks are per category. */
export function LiveTabs({
  eventId,
  categoryId,
  current,
}: {
  eventId: string;
  categoryId?: string;
  current: "live" | "flow" | "leaderboard";
}) {
  const category = categoryId ?? categories.find((c) => c.eventId === eventId)?.id;
  const items = [{ key: "live", href: `/live/${eventId}`, label: "Battle" }];
  if (category) {
    items.push(
      { key: "flow", href: `/flow/${category}`, label: "Flow" },
      { key: "leaderboard", href: `/leaderboard/${category}`, label: "Ranks" },
    );
  }
  return (
    <SegmentedLinks
      label="Event views"
      items={items}
      current={items.find((item) => item.key === current)!.href}
    />
  );
}

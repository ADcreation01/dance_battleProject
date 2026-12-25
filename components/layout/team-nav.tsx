"use client";

import {
  CalendarDays,
  CreditCard,
  Crown,
  ExternalLink,
  LayoutGrid,
  Mic,
  Monitor,
  Play,
  ScanLine,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { can, type EventTool } from "@/lib/auth/access";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { BottomNav } from "./bottom-nav";
import { isCurrent } from "./nav-link";

type Item = {
  label: string;
  /** Short label for the phone tab bar; items without one are on the laptop side nav only. */
  tab?: string;
  href: string;
  tool?: EventTool;
  icon: typeof LayoutGrid;
  exact?: boolean;
};

function teamItems(eventId: string, slug: string): Item[] {
  const base = `/organizer/events/${eventId}`;
  return [
    {
      label: "Overview",
      tab: "Overview",
      href: base,
      tool: "manage",
      icon: LayoutGrid,
      exact: true,
    },
    { label: "Event & categories", href: `${base}/setup`, tool: "manage", icon: CalendarDays },
    { label: "Registrations", href: `${base}/registrations`, tool: "manage", icon: Users },
    {
      label: "Payments",
      tab: "Payments",
      href: `${base}/payments`,
      tool: "payments",
      icon: CreditCard,
    },
    { label: "Check-in", tab: "Check-in", href: `/gate/${eventId}`, tool: "gate", icon: ScanLine },
    { label: "Run of show", tab: "Show", href: `/control/${eventId}`, tool: "control", icon: Play },
    { label: "MC page", tab: "MC", href: `/mc/${eventId}`, tool: "control", icon: Mic },
    { label: "Results", href: `${base}/results`, tool: "manage", icon: Crown },
    { label: "Judges & staff", href: `${base}/staff`, tool: "manage", icon: ShieldCheck },
    { label: "Battle screen", tab: "Screen", href: `/screen/${eventId}`, icon: Monitor },
    { label: "Public page", href: `/event/${slug}`, icon: ExternalLink },
  ];
}

/** Only the tools this person may use for this event. */
function useTeamItems(eventId: string, slug: string): Item[] {
  const { session } = useSession();
  const items = teamItems(eventId, slug).filter(
    (item) => !item.tool || can(session, { tool: item.tool, eventId }),
  );
  return items.some((item) => item.tool) ? items : [];
}

export function TeamSideNav({ eventId, slug }: { eventId: string; slug: string }) {
  const items = useTeamItems(eventId, slug);
  const pathname = usePathname();
  return (
    <nav aria-label="Event" className="flex flex-col gap-0.5">
      {items.map(({ href, label, icon: Icon, exact }) => {
        const current = isCurrent(pathname, href, exact);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2.5 rounded-full px-3.5 text-[13px]",
              current
                ? "from-primary-deep to-secondary-deep text-foreground bg-linear-to-r"
                : "text-muted",
            )}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function TeamTabs({ eventId, slug }: { eventId: string; slug: string }) {
  const items = useTeamItems(eventId, slug)
    .filter((item) => item.tab)
    .map(({ href, tab, icon: Icon, exact }) => ({
      href,
      label: tab!,
      exact,
      icon: <Icon aria-hidden className="size-5.5" />,
    }));
  // Someone with a single tool, such as gate staff, needs no tab bar for it.
  if (items.filter((item) => !item.href.startsWith("/screen/")).length < 2) return null;
  return <BottomNav items={items} className="lg:hidden print:hidden" />;
}

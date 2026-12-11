"use client";

import { CalendarDays, House, Ticket, User, Zap } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSession } from "@/lib/auth/session";
import { BottomNav } from "./bottom-nav";

const icon = "size-5.5";

const items = [
  { href: "/dancer", label: "Home", icon: <House aria-hidden className={icon} />, exact: true },
  { href: "/dancer/events", label: "Events", icon: <CalendarDays aria-hidden className={icon} /> },
  { href: "/dancer/tickets", label: "Tickets", icon: <Ticket aria-hidden className={icon} /> },
  // The sample event. Step 4 points this at the event the person is part of.
  { href: "/live/winter-clash", label: "Live", icon: <Zap aria-hidden className={icon} /> },
  { href: "/dancer/me", label: "Me", icon: <User aria-hidden className={icon} /> },
];

/** On public pages the tabs show only to people who are logged in. */
export function DancerNav({ signedInOnly = false }: { signedInOnly?: boolean }) {
  const { status } = useSession();
  const pathname = usePathname();
  if (signedInOnly && status !== "signed-in") return null;
  // The event page has its own bottom bar with the register button.
  if (pathname.startsWith("/event/") || pathname.startsWith("/dancer/events/")) return null;
  // So do the register and pay screens, which are two steps of one flow.
  if (
    pathname.startsWith("/dancer/register/") ||
    /^\/dancer\/entries\/[^/]+\/pay$/.test(pathname)
  ) {
    return null;
  }
  return <BottomNav items={items} />;
}

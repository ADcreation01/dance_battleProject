"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isCurrent } from "./nav-link";

export type NavItem = { href: string; label: string; icon: React.ReactNode; exact?: boolean };

export function BottomNav({ items, className }: { items: NavItem[]; className?: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className={cn(
        "bg-background/95 sticky bottom-0 z-20 flex justify-around rounded-t-3xl border-t px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),0.5rem)] backdrop-blur",
        className,
      )}
    >
      {items.map((item) => {
        const current = isCurrent(pathname, item.href, item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 text-[11px]",
              current ? "text-accent" : "text-muted",
            )}
          >
            <span
              className={cn(
                "rounded-full px-3.5 py-0.5 transition-colors duration-200",
                current && "bg-primary/25",
              )}
            >
              {item.icon}
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

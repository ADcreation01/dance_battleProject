"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { activeView, roleViews } from "@/lib/auth/access";
import { chooseRole, useChosenRole } from "@/lib/auth/active-role";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

/** AUTH-2: one pill at the top; switching is a client-side page change, with no reload. */
export function RoleSwitcher() {
  const { session } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const chosen = useChosenRole(session?.userId);
  if (!session) return null;

  const views = roleViews(session);
  const held = views.some((v) => v.id === chosen) ? chosen : null;
  const current = views.find((v) => v.id === activeView(pathname, held)) ?? views[0];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex min-h-11 items-center"
      >
        <span className="bg-primary-deep inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase">
          {current.label}
          <ChevronDown aria-hidden className="size-3.5" />
        </span>
        <span className="sr-only">Switch role</span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Switch role">
        <p className="text-muted mb-1 text-xs">
          One account can hold several roles. Each opens its own view.
        </p>
        <ul>
          {views.map((view) => (
            <li key={view.id}>
              <Link
                href={view.href}
                onClick={() => {
                  chooseRole(session.userId, view.id);
                  setOpen(false);
                }}
                className={cn(
                  "rounded-control bg-surface-raised mt-2 flex min-h-14 items-center gap-3 border px-3 py-2",
                  view.id === current.id && "border-primary",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{view.label}</span>
                  <span className="text-muted block text-xs">{view.hint}</span>
                </span>
                {view.id === current.id && <Check aria-label="Current" className="size-4.5" />}
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

"use client";

import { Bell, CircleCheck, CircleX, Ticket, Trophy, Users, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { formatDayMonth, formatTime } from "@/lib/format";
import { notifications, type NotificationKind } from "@/lib/mock/notifications";
import { cn } from "@/lib/utils";

const icons: Record<NotificationKind, { icon: typeof Bell; className: string }> = {
  payment_approved: { icon: CircleCheck, className: "text-success" },
  payment_rejected: { icon: CircleX, className: "text-danger" },
  ticket_ready: { icon: Ticket, className: "text-accent" },
  crew_invite: { icon: Users, className: "text-accent" },
  up_next: { icon: Zap, className: "text-warning" },
  results: { icon: Trophy, className: "text-gold" },
};

/** NOT-1: payment decisions, tickets, crew invites and results. */
export function NotificationList() {
  const [read, setRead] = useState(false);
  const unread = read ? 0 : notifications.filter((n) => n.unread).length;

  if (notifications.length === 0) {
    return (
      <EmptyState
        title="Nothing yet"
        action={
          <Link href="/dancer/events" className={buttonClass()}>
            Find an event
          </Link>
        }
      >
        Payment decisions, tickets and results show up here.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p aria-live="polite" className="text-muted text-[13px]">
          {unread ? `${unread} new` : "All caught up"}
        </p>
        <Button variant="secondary" size="sm" disabled={unread === 0} onClick={() => setRead(true)}>
          Mark all as read
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {notifications.map((n) => {
          const { icon: Icon, className } = icons[n.kind];
          const isNew = n.unread && !read;
          return (
            <li key={n.id}>
              <Link
                href={n.href}
                className={cn(
                  "rounded-card bg-surface flex min-h-18 items-start gap-3 border p-3.5",
                  isNew && "border-primary",
                )}
              >
                <Icon aria-hidden className={cn("mt-0.5 size-5.5 shrink-0", className)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold">{n.title}</span>
                    {isNew && (
                      <>
                        <span aria-hidden className="bg-primary size-2 rounded-full" />
                        <span className="sr-only">New</span>
                      </>
                    )}
                  </span>
                  <span className="text-muted block text-[13px]">{n.body}</span>
                  <span className="text-muted mt-1 block text-[11px]">
                    {formatDayMonth(n.at)} · {formatTime(n.at)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

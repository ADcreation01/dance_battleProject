"use client";

import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { useTeamEvent } from "@/lib/data/team-event";
import { AccountLink } from "./account-link";
import { Brand } from "./brand";
import { RoleSwitcher } from "./role-switcher";
import { TeamSideNav, TeamTabs } from "./team-nav";
import { ViewToggle } from "./view-toggle";

/** Layout for organizer, approver, gate and host screens: tabs on a phone, side nav on a laptop. */
export function TeamShell({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  const found = useTeamEvent(eventId);
  if (found.status === "loading") return <PageSkeleton />;
  if (found.status === "missing") {
    return (
      <EmptyState title="Event not found">
        Check the link, or log in with the account that runs this event.
      </EmptyState>
    );
  }
  const event = found.event;

  // --team-tabs is the height of the phone tab bar when there is one, so sticky bars sit above it.
  return (
    <div className="flex min-h-dvh flex-col has-[nav[aria-label=Main]]:[--team-tabs:3.8rem] lg:grid lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="bg-surface hidden border-r px-3.5 py-4 lg:block print:hidden">
        <Brand href="/organizer" />
        <div className="bg-surface-raised my-3 rounded-lg border p-2.5 text-xs">
          <span className="display-name text-muted block text-[10px] tracking-widest">Event</span>
          <strong>{event.name}</strong>
        </div>
        <TeamSideNav eventId={event.id} slug={event.slug} />
      </aside>

      <div className="stage-glow flex min-h-dvh min-w-0 flex-col">
        <header className="flex items-center gap-2 px-4.5 pt-[calc(env(safe-area-inset-top)+0.5rem)] print:hidden">
          <p className="display-name min-w-0 flex-1 truncate text-base lg:invisible">
            {event.name}
          </p>
          {/* A laptop has the side menu either way, so the button is for tablets. */}
          <ViewToggle className="lg:hidden" />
          <RoleSwitcher />
          <AccountLink className="grid" />
        </header>
        <main className="mx-auto w-full max-w-md flex-1 px-4.5 py-3 wide:max-w-none lg:mx-0 lg:max-w-none lg:px-8">
          {children}
        </main>
        <TeamTabs eventId={event.id} slug={event.slug} />
      </div>
    </div>
  );
}

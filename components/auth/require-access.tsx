"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { can, type Access } from "@/lib/auth/access";
import { useSession } from "@/lib/auth/session";

function whatToDo(access: Access): string {
  if (typeof access === "object") {
    return "crewId" in access
      ? "Only the crew captain can manage this crew."
      : "Ask the event organizer to add you for this event.";
  }
  switch (access) {
    case "organizer":
      return "Apply to become an organizer, then wait for approval.";
    case "artist":
      return "Turn on your artist profile first.";
    case "staff":
      return "Ask an event organizer to add you as staff.";
    default:
      return "This area is for the Battlekrew team.";
  }
}

/**
 * Shows its children only to people allowed to open the screen. This is for the interface;
 * the database enforces the same rules on the data from step 4.
 */
export function RequireAccess({ access, children }: { access: Access; children: React.ReactNode }) {
  const { status, session } = useSession();
  const pathname = usePathname();

  if (status === "loading") return <PageSkeleton />;

  if (status === "signed-out") {
    // Only reached in the browser (the server renders the loading state), so window exists.
    // Keep the query, for example the category chosen on the event page.
    const next = pathname + window.location.search;
    return (
      <EmptyState
        title="Log in to continue"
        action={
          <Link href={`/login?next=${encodeURIComponent(next)}`} className={buttonClass()}>
            Log in
          </Link>
        }
      >
        You need an account for this page.
      </EmptyState>
    );
  }

  if (!can(session, access)) {
    return (
      <EmptyState
        title="No access"
        action={
          <Link href="/dancer" className={buttonClass({ variant: "secondary" })}>
            Go to home
          </Link>
        }
      >
        {whatToDo(access)}
      </EmptyState>
    );
  }

  return children;
}

"use client";

import { Gavel, Megaphone, Presentation } from "lucide-react";
import { LinkRow } from "@/components/ui/link-row";
import { useSession } from "@/lib/auth/session";

/** SHR-1: "My assignments" and "My events" appear only for people who hold those roles. */
export function HomeShortcuts() {
  const { session } = useSession();
  if (!session) return null;
  const judges = session.staff.some((s) => s.role === "judge" || s.role === "head_judge");
  const organizes = session.accountRoles.includes("organizer");
  return (
    <ul className="flex flex-col gap-2 wide:grid wide:grid-cols-2 wide:xl:grid-cols-3">
      {judges && (
        <li>
          <LinkRow
            href="/judge"
            leading={<Gavel aria-hidden className="text-accent size-5.5" />}
            title="My assignments"
            note="Events where you judge"
          />
        </li>
      )}
      {organizes && (
        <li>
          <LinkRow
            href="/organizer"
            leading={<Presentation aria-hidden className="text-accent size-5.5" />}
            title="My events"
            note="Registrations, payments and results"
          />
        </li>
      )}
      {!organizes && (
        <li>
          <LinkRow
            href="/dancer/become-organizer"
            leading={<Megaphone aria-hidden className="text-accent size-5.5" />}
            title="Run your own events"
            note="Apply to become an organizer"
          />
        </li>
      )}
    </ul>
  );
}

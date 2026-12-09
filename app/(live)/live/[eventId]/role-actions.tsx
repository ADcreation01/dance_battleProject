"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { can } from "@/lib/auth/access";
import { useSession } from "@/lib/auth/session";
import type { LiveBattle } from "@/lib/mock/show";

/** The live view is the same for everyone; roles only add buttons where they can act (SHR-2). */
export function RoleActions({
  eventId,
  yourTurn,
}: {
  eventId: string;
  yourTurn?: LiveBattle["yourTurn"];
}) {
  const { session } = useSession();
  if (!session) return null;
  const control = can(session, { tool: "control", eventId });
  const judge = can(session, { tool: "judge", eventId });

  return (
    <div className="flex flex-col gap-2">
      {yourTurn && (
        <div className="rounded-card bg-primary text-primary-foreground flex items-center gap-3 p-3.5">
          <Bell aria-hidden className="size-5 shrink-0" />
          <p>
            <span className="block font-semibold">
              You&apos;re up in {yourTurn.inBattles} battles
            </span>
            <span className="block text-xs">{yourTurn.note}</span>
          </p>
        </div>
      )}
      {judge && (
        <Link href={`/judge/${eventId}`} className={buttonClass({ block: true })}>
          Go to vote screen
        </Link>
      )}
      {control && (
        <Link
          href={`/control/${eventId}`}
          className={buttonClass({ variant: "secondary", block: true })}
        >
          Open run of show
        </Link>
      )}
    </div>
  );
}

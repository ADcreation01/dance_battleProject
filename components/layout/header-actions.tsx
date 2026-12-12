"use client";

import { Bell, LogOut } from "lucide-react";
import Link from "next/link";
import { isAdminOnly } from "@/lib/auth/access";
import { signOut, useSession } from "@/lib/auth/session";
import { AccountLink } from "./account-link";

/** Account and notifications on the right of the top bar. The super admin gets "Log out" instead. */
export function HeaderActions() {
  const { session } = useSession();
  if (isAdminOnly(session)) {
    return (
      <button
        type="button"
        onClick={signOut}
        aria-label="Log out"
        className="bg-surface-raised grid size-11 place-items-center rounded-full border"
      >
        <LogOut aria-hidden className="size-4.5" />
      </button>
    );
  }
  return (
    <>
      {/* Phones use the "Me" tab; there is no room for both. */}
      <AccountLink className="hidden md:grid" />
      <Link
        href="/notifications"
        aria-label="Notifications"
        className="bg-surface-raised grid size-11 place-items-center rounded-full border"
      >
        <Bell aria-hidden className="size-4.5" />
      </Link>
    </>
  );
}

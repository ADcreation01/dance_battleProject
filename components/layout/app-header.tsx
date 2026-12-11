import { Bell } from "lucide-react";
import Link from "next/link";
import { AccountLink } from "./account-link";
import { Brand } from "./brand";
import { RoleSwitcher } from "./role-switcher";
import { ViewToggle } from "./view-toggle";

/** Top bar for logged-in screens: brand, role pill, account on wide screens, notifications. */
export function AppHeader() {
  return (
    <header
      data-app-header
      className="flex items-center gap-2 px-4.5 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-1 wide:lg:px-10"
    >
      <Brand href="/dancer" />
      <span className="flex-1" />
      <ViewToggle />
      <RoleSwitcher />
      {/* Phones use the "Me" tab; there is no room for both. */}
      <AccountLink className="hidden md:grid" />
      <Link
        href="/notifications"
        aria-label="Notifications"
        className="bg-surface-raised grid size-11 place-items-center rounded-full border"
      >
        <Bell aria-hidden className="size-4.5" />
      </Link>
    </header>
  );
}

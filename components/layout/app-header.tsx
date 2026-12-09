import { Bell } from "lucide-react";
import Link from "next/link";
import { Brand } from "./brand";
import { RoleSwitcher } from "./role-switcher";

/** Top bar for logged-in screens: brand, role pill, notifications. */
export function AppHeader() {
  return (
    <header className="flex items-center gap-2 px-4.5 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-1">
      <Brand href="/dancer" />
      <span className="flex-1" />
      <RoleSwitcher />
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

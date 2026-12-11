import { User } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** The way to your profile and "Log out" on screens that have no "Me" tab. */
export function AccountLink({ className }: { className?: string }) {
  return (
    <Link
      href="/dancer/me"
      aria-label="My account"
      className={cn(
        "bg-surface-raised size-11 shrink-0 place-items-center rounded-full border",
        className,
      )}
    >
      <User aria-hidden className="size-4.5" />
    </Link>
  );
}

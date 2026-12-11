import Link from "next/link";
import { Brand } from "./brand";
import { MotionToggle } from "./motion-toggle";
import { SiteLoginLink } from "./site-login-link";

const links = [
  { href: "/events", label: "Events" },
  { href: "/events?tab=live", label: "Live now" },
  { href: "/for-organizers", label: "For organizers" },
];

export function SiteHeader() {
  return (
    <header className="bg-background/90 sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] backdrop-blur">
      {/* On a phone the links drop to a second row. */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-4 py-1.5 lg:gap-x-6">
        <Brand />
        <nav
          aria-label="Site"
          className="order-last flex w-full gap-6 text-[13px] sm:order-0 sm:w-auto"
        >
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="flex min-h-11 min-w-11 items-center">
              {link.label}
            </Link>
          ))}
        </nav>
        <span className="flex-1" />
        <MotionToggle />
        <SiteLoginLink />
      </div>
    </header>
  );
}

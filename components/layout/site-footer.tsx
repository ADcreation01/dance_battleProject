import Link from "next/link";

const links = [
  { href: "/events", label: "Events" },
  { href: "/for-organizers", label: "For organizers" },
  { href: "/about", label: "About and contact" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  // Temporary, for review. Remove with /preview before go-live.
  { href: "/preview", label: "All screens (preview)" },
];

export function SiteFooter() {
  return (
    <footer className="text-muted bg-surface/50 mt-10 rounded-t-[2rem] border-t px-4 py-7 text-[13px]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5">
        <p className="w-full sm:w-auto sm:flex-1">Battlekrew · dance battles, run end to end</p>
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="flex min-h-11 min-w-11 items-center">
            {link.label}
          </Link>
        ))}
      </div>
    </footer>
  );
}

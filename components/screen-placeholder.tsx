// Stands in for a screen until step 3 ports it from the prototype. Delete when none are left.
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Pill } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function ScreenPlaceholder({
  title,
  ids,
  about,
  backHref,
  links,
}: {
  title: string;
  /** PRD requirement IDs this screen will meet. */
  ids?: string[];
  about: string;
  backHref?: string;
  links?: { href: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title={title} backHref={backHref} />
      <Card className="flex flex-col gap-2 border-dashed">
        <p>{about}</p>
        <div className="flex flex-wrap gap-1.5">
          <Pill tone="warning">Screen comes in step 3</Pill>
          {ids?.map((id) => (
            <Pill key={id}>{id}</Pill>
          ))}
        </div>
      </Card>
      {links && (
        <ul className="flex flex-col gap-2">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="rounded-control bg-surface flex min-h-13 items-center justify-between gap-3 border px-3.5 font-semibold"
              >
                {link.label}
                <ChevronRight aria-hidden className="text-muted size-4.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

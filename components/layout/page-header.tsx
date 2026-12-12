import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function PageHeader({
  title,
  backHref,
  children,
}: {
  title: string;
  backHref?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      {backHref && (
        <Link
          href={backHref}
          aria-label="Back"
          className="bg-surface-raised grid size-11 shrink-0 place-items-center rounded-full border"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Link>
      )}
      <h1 className="display-title page-title min-w-0 flex-1 text-4xl">{title}</h1>
      {children}
    </div>
  );
}

import Link from "next/link";
import { cn } from "@/lib/utils";

/** Page width for the public website. */
export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4", className)} {...props} />;
}

/** A titled block with an optional "see all" link. */
export function Section({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: { href: string; label: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("mt-9", className)}>
      <div className="mb-3.5 flex min-h-11 items-center justify-between gap-3">
        <h2 className="display-title flex items-center gap-2.5 text-[1.7rem] lg:text-4xl">
          <span
            aria-hidden
            className="from-accent to-secondary h-[0.9em] w-1 shrink-0 rounded-full bg-linear-to-b"
          />
          {title}
        </h2>
        {action && (
          <Link
            href={action.href}
            className="bg-surface-raised text-foreground hover:border-accent/60 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-transparent px-4 text-[13px] font-semibold transition-colors"
          >
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Three headline numbers on profiles. */
export function Stats({ items }: { items: { value: string; label: string }[] }) {
  return (
    <dl className="grid grid-cols-3 gap-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-card bg-surface tile-tint flex flex-col border p-2.5 text-center"
        >
          <dt className="text-muted order-2 text-[11px]">{item.label}</dt>
          <dd className="display-name text-2xl">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

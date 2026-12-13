import Link from "next/link";
import { cn } from "@/lib/utils";

/** Page width for the public website. */
export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4", className)} {...props} />;
}

/** A titled block with an optional "see all" link. */
export function Section({
  title,
  eyebrow,
  action,
  className,
  children,
}: {
  title: string;
  /** A small label above the title, such as "Passes". */
  eyebrow?: string;
  action?: { href: string; label: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("mt-9", className)}>
      <div className="mb-4 flex min-h-11 items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="text-accent mb-1 text-[11px] font-bold tracking-[0.22em] uppercase">
              {eyebrow}
            </p>
          )}
          <h2 className="display-title flex items-center gap-3 text-[1.7rem] lg:text-4xl">
            <span className="shrink-0">{title}</span>
            <span
              aria-hidden
              className="from-accent/60 h-px min-w-6 flex-1 rounded-full bg-linear-to-r to-transparent"
            />
          </h2>
        </div>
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
        <div key={item.label} className="rounded-card glass-card flex flex-col p-2.5 text-center">
          <dt className="text-muted order-2 text-[11px]">{item.label}</dt>
          <dd className="display-name text-2xl">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

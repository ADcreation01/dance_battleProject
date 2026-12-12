// Loading and empty states. Every list and page needs these plus the error state in route-error.
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("bg-surface-raised animate-pulse rounded-2xl", className)} />
  );
}

export function PageSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-3 p-4.5">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-28" />
      <Skeleton className="h-16" />
      <Skeleton className="h-16" />
    </div>
  );
}

/** Used for "nothing here yet" and "you cannot open this". */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
      <h1 className="display-title text-3xl">{title}</h1>
      {children && <p className="text-muted max-w-72">{children}</p>}
      {action}
    </div>
  );
}

import { cn } from "@/lib/utils";

/** JDG-7: green when everything is saved on the server, amber while something waits. */
export function SyncDot({ queued, online }: { queued: number; online: boolean }) {
  const label = !online
    ? `Offline · ${Math.max(queued, 1)} queued`
    : queued > 0
      ? "Saved · syncing"
      : "Synced";
  const waiting = !online || queued > 0;
  return (
    <span
      role="status"
      className="bg-surface-raised inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold whitespace-nowrap"
    >
      <span
        aria-hidden
        className={cn("size-2.5 rounded-full", waiting ? "bg-warning" : "bg-success")}
      />
      {label}
    </span>
  );
}

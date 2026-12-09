import { LiveBadge } from "@/components/ui/badge";

/** Logo, event name, what is on, and the LIVE badge: the same top bar on every projector view. */
export function ScreenHeader({
  eventName,
  subtitle,
  live = true,
}: {
  eventName: string;
  subtitle: string;
  live?: boolean;
}) {
  return (
    <header className="absolute inset-x-16 top-7 z-10 flex items-center gap-4">
      <span className="display-title bg-primary text-primary-foreground grid size-14 place-items-center rounded-2xl text-2xl">
        BK
      </span>
      <div>
        <p className="display-title text-[34px]">{eventName}</p>
        <p className="display-name text-muted text-[15px] tracking-[0.12em]">{subtitle}</p>
      </div>
      <span className="flex-1" />
      {live && (
        <span className="scale-[1.6] origin-right">
          <LiveBadge />
        </span>
      )}
    </header>
  );
}

/** The strip along the bottom: what is next on the left, where to follow on a phone on the right. */
export function ScreenFooter({
  label,
  children,
  url,
}: {
  label: string;
  children: React.ReactNode;
  url: string;
}) {
  return (
    <footer className="bg-background/80 absolute inset-x-0 bottom-0 z-10 flex h-24 items-center gap-6 border-t px-16 text-[28px] backdrop-blur">
      <span className="display-name text-gold text-base tracking-[0.12em]">{label}</span>
      <div className="flex min-w-0 flex-1 items-center gap-5">{children}</div>
      <span className="text-muted text-[17px]">{url}</span>
    </footer>
  );
}

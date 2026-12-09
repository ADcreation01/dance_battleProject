import { ScreenHeader } from "./screen-frame";

/** Between battles, during solo scoring and breaks. Shows nothing private. */
export function WaitingView({ eventName, venue }: { eventName: string; venue: string }) {
  return (
    <div className="stage-glow relative h-full w-full">
      <ScreenHeader eventName={eventName} subtitle={venue.toUpperCase()} live={false} />
      <div className="flex h-full flex-col items-center justify-center gap-8 text-center">
        <p className="display-title text-[170px] leading-none">Next up soon</p>
        <p className="text-muted text-[38px]">
          Follow the live battle on your phone: battlekrew.app/live
        </p>
      </div>
    </div>
  );
}

import { QrCode } from "@/components/stage/qr-code";
import { ScreenHeader } from "./screen-frame";

/**
 * LIVE-2: between battles and during breaks. Says what comes next when the host has lined it up,
 * and gives the crowd a code to follow the event on their phones. Shows nothing private.
 */
export function WaitingView({
  eventName,
  venue,
  follow,
  upNext,
}: {
  eventName: string;
  venue: string;
  /** Where to follow on a phone, without the scheme. */
  follow: string;
  /** The next battle that is ready, if the host has one lined up. */
  upNext: { title: string; note: string } | null;
}) {
  return (
    <div className="stage-glow relative h-full w-full">
      <ScreenHeader eventName={eventName} subtitle={venue.toUpperCase()} live={false} />
      <div className="absolute top-[230px] left-[120px] w-[1100px]">
        {upNext ? (
          <section aria-label="Up next">
            <p className="display-name text-gold text-[40px] tracking-[0.3em]">UP NEXT</p>
            <p className="display-title mt-6 text-[150px] leading-[0.95]">{upNext.title}</p>
            <p className="text-muted mt-8 text-[44px]">{upNext.note}</p>
          </section>
        ) : (
          <>
            <p className="display-title text-[170px] leading-[0.95]">Back in a moment</p>
            <p className="text-muted mt-8 text-[44px]">The next battle is being lined up.</p>
          </>
        )}
      </div>
      <aside
        aria-label="Follow on your phone"
        className="absolute top-[250px] right-[140px] flex w-[440px] flex-col items-center gap-6 text-center"
      >
        <QrCode value={`https://${follow}`} label={`Scan to open ${follow}`} className="w-full" />
        <p className="display-name text-[36px] tracking-[0.08em]">FOLLOW ON YOUR PHONE</p>
        <p className="text-muted text-[28px] break-all">{follow.split("/")[0]}</p>
      </aside>
    </div>
  );
}

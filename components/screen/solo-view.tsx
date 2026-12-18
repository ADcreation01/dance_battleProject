import { Crown } from "lucide-react";
import { ScreenFooter, ScreenHeader } from "./screen-frame";
import type { StageShow } from "@/lib/screen/stage-show";
import { cn } from "@/lib/utils";

/**
 * STG-4: a solo stage on the projector. While judges are scoring it shows only that; scores stay
 * private. Once the organizer publishes the results it lists the placements.
 */
export function SoloView({
  eventName,
  show,
  follow,
}: {
  eventName: string;
  show: StageShow;
  /** Where to follow on a phone, shown on the right of the footer. */
  follow: string;
}) {
  const published = show.placements.length > 0;
  return (
    <div className="relative h-full w-full">
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background: published
            ? "radial-gradient(900px 700px at 70% 45%, color-mix(in srgb, var(--gold) 20%, transparent), transparent 65%), radial-gradient(800px 600px at 0% 100%, color-mix(in srgb, var(--primary) 35%, transparent), transparent 70%)"
            : "radial-gradient(900px 700px at 30% 50%, color-mix(in srgb, var(--primary) 45%, transparent), transparent 70%)",
        }}
      />
      <ScreenHeader
        eventName={eventName}
        subtitle={show.category.toUpperCase()}
        live={!published}
      />

      {published ? (
        <section aria-label="Results" className="absolute top-[190px] right-[160px] left-[160px]">
          <h2 className="display-name text-gold text-[34px] tracking-[0.3em]">RESULTS</h2>
          <ol className="mt-4">
            {show.placements.map((row, index) => (
              <li
                key={`${row.place}-${row.name}`}
                className={cn("flex items-center gap-8 border-b py-3", index === 0 && "text-gold")}
              >
                <span className="display-title w-[110px] text-center text-[72px] leading-none">
                  {row.place}
                </span>
                {index === 0 && <Crown aria-hidden className="text-gold size-14" />}
                <b
                  className={cn(
                    "display-title flex-1 truncate leading-none",
                    index < 3 ? "text-[84px]" : "text-[52px]",
                  )}
                >
                  {row.name}
                </b>
                {row.tied && <span className="text-muted text-[28px]">tied</span>}
                {row.total !== null && (
                  <span className="display-title text-[60px]">{row.total}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <div className="absolute top-[300px] left-[160px] w-[1500px]">
          <p className="display-title text-[190px] leading-[0.95]">{show.category}</p>
          <p className="display-name text-accent mt-8 text-[56px] tracking-[0.08em]">
            JUDGES ARE SCORING
          </p>
          <p className="text-muted mt-6 text-[34px]">
            {show.total} {show.total === 1 ? "artist" : "artists"} on stage. Scores stay private
            until the organizer announces the results.
          </p>
        </div>
      )}

      <ScreenFooter label="SOLO STAGE" url={follow}>
        <b className="display-title text-[34px]">
          {published ? "Congratulations to everyone on stage" : "Results are announced soon"}
        </b>
      </ScreenFooter>
    </div>
  );
}

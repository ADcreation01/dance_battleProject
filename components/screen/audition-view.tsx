import { Avatar } from "@/components/ui/avatar";
import { BigRing } from "./big-ring";
import { ScreenFooter, ScreenHeader } from "./screen-frame";

export type AuditionShow = {
  /** The artist on stage. `number` is their place in the running order, when it is known. */
  current: { name: string; note: string; number?: string } | null;
  /** The next few artists. Null when the running order is private, as it is on the live screen. */
  next: readonly { number: string; name: string }[] | null;
  /** How many are done, when known. Null shows only how many artists there are. */
  progress: { done: number; total: number } | null;
  /** What to say when nobody is on stage. */
  idle: { title: string; note: string };
  /** Artists in the category. */
  total: number;
};

/**
 * AUD-1: who is on stage, a clock, and the next few in the queue. Results are never shown here:
 * they are announced by the organizer when published.
 */
export function AuditionView({
  eventName,
  category,
  show,
  left,
  seconds,
  follow,
}: {
  eventName: string;
  /** The audition's name, shown in the top bar. */
  category: string;
  show: AuditionShow;
  left: number | null;
  seconds: number;
  /** Where to follow on a phone, shown on the right of the footer. */
  follow: string;
}) {
  const { current, next, progress } = show;
  return (
    <div className="relative h-full w-full">
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(900px 700px at 30% 50%, color-mix(in srgb, var(--primary) 45%, transparent), transparent 70%), radial-gradient(600px 500px at 100% 100%, color-mix(in srgb, var(--secondary) 20%, transparent), transparent 70%)",
        }}
      />
      <ScreenHeader
        eventName={eventName}
        subtitle={`${category.toUpperCase()} · ${seconds >= 60 ? `${Math.round(seconds / 60)} MIN` : `${seconds} SEC`} EACH`}
      />

      <div
        className={
          next
            ? "absolute top-[250px] left-[120px] w-[1000px]"
            : "absolute top-[250px] left-[120px] w-[1150px]"
        }
      >
        {current ? (
          <>
            <span className="display-name bg-danger text-danger-foreground rounded-xl px-5 py-2.5 text-[24px]">
              ON STAGE
            </span>
            {current.number && (
              <p className="text-muted mt-10 font-mono text-[40px]">#{current.number}</p>
            )}
            <p
              className={`display-title leading-none ${current.number ? "" : "mt-10"} ${current.name.length > 12 ? "text-[150px]" : "text-[220px]"}`}
            >
              {current.name}
            </p>
            {current.note && (
              <p className="display-name text-accent text-[40px] tracking-[0.06em]">
                {current.note.toUpperCase()}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="display-title text-[160px] leading-none">{show.idle.title}</p>
            <p className="text-muted mt-6 text-[34px]">{show.idle.note}</p>
          </>
        )}
      </div>
      {current && left !== null && (
        <div className="absolute top-[300px] left-[1280px]">
          <BigRing left={left} total={seconds} size={300} />
        </div>
      )}

      {next && (
        <aside aria-label="Up next" className="absolute top-[180px] right-16 w-[330px]">
          <h2 className="display-name text-gold text-[28px] tracking-[0.1em]">UP NEXT</h2>
          {next.length ? (
            <ol>
              {next.map((artist, i) => (
                <li
                  key={artist.number}
                  style={{ opacity: 1 - i * 0.18 }}
                  className="flex items-center gap-4 border-b py-[18px]"
                >
                  <span className="text-muted font-mono text-[22px]">#{artist.number}</span>
                  <Avatar name={artist.name} ring="none" size="md" />
                  <b className="display-title text-[40px]">{artist.name}</b>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted mt-4 text-[24px]">Nobody waiting</p>
          )}
        </aside>
      )}

      <ScreenFooter label="AUDITION" url={follow}>
        {progress ? (
          <>
            <div
              className="bg-foreground/15 h-3 max-w-[900px] flex-1 overflow-hidden rounded-full"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
            >
              <i
                className="bg-primary block h-full"
                style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }}
              />
            </div>
            <b className="display-title text-[34px]">
              {progress.done} of {progress.total} done
            </b>
          </>
        ) : (
          <b className="display-title text-[34px]">
            {show.total} {show.total === 1 ? "artist" : "artists"} in this audition · results are
            announced by the organizer
          </b>
        )}
      </ScreenFooter>
    </div>
  );
}

import { Avatar } from "@/components/ui/avatar";
import { BigRing } from "./big-ring";
import { ScreenFooter, ScreenHeader } from "./screen-frame";
import { onStage, type AuditionQueue } from "@/lib/battle/queue";
import { artists } from "@/lib/mock/judging";

/**
 * AUD-1: who is on stage, a clock, and the next few in the queue. Results are never shown here:
 * they are announced by the organizer when published.
 */
export function AuditionView({
  eventName,
  queue,
  left,
  seconds,
}: {
  eventName: string;
  queue: AuditionQueue;
  left: number | null;
  seconds: number;
}) {
  const stageId = onStage(queue);
  const current = artists.find((a) => a.id === stageId);
  const number = (id: string) => String(queue.order.indexOf(id) + 1).padStart(2, "0");
  const next = queue.order.filter((id) => queue.status[id] === "waiting").slice(0, 4);
  const done = queue.order.filter((id) => queue.status[id] === "done").length;
  const total = queue.order.length;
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
        subtitle={`OPEN AUDITIONS · ${Math.round(seconds / 60)} MIN EACH`}
      />

      <div className="absolute top-[250px] left-[120px] w-[1000px]">
        {current && stageId ? (
          <>
            <span className="display-name bg-danger text-danger-foreground rounded-xl px-5 py-2.5 text-[24px]">
              ON STAGE
            </span>
            <p className="text-muted mt-10 font-mono text-[40px]">#{number(stageId)}</p>
            <p className="display-title text-[220px] leading-none">{current.name}</p>
            <p className="display-name text-accent text-[40px] tracking-[0.06em]">
              {current.note.toUpperCase()}
            </p>
          </>
        ) : (
          <>
            <p className="display-title text-[160px] leading-none">
              {done > 0 ? "That's everyone" : "Auditions start soon"}
            </p>
            <p className="text-muted mt-6 text-[34px]">
              {done > 0
                ? "Results will be announced by the organizer."
                : "The host will call the first artist."}
            </p>
          </>
        )}
      </div>
      {current && left !== null && (
        <div className="absolute top-[300px] left-[1180px]">
          <BigRing left={left} total={seconds} size={300} />
        </div>
      )}

      <aside aria-label="Up next" className="absolute top-[180px] right-16 w-[330px]">
        <h2 className="display-name text-gold text-[28px] tracking-[0.1em]">UP NEXT</h2>
        {next.length ? (
          <ol>
            {next.map((id, i) => (
              <li
                key={id}
                style={{ opacity: 1 - i * 0.18 }}
                className="flex items-center gap-4 border-b py-[18px]"
              >
                <span className="text-muted font-mono text-[22px]">#{number(id)}</span>
                <Avatar name={artists.find((a) => a.id === id)?.name ?? ""} ring="none" size="md" />
                <b className="display-title text-[40px]">
                  {artists.find((a) => a.id === id)?.name}
                </b>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted mt-4 text-[24px]">Nobody waiting</p>
        )}
      </aside>

      <ScreenFooter label="PROGRESS" url="Results are not shown on screen">
        <div
          className="bg-foreground/15 h-3 max-w-[900px] flex-1 overflow-hidden rounded-full"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        >
          <i className="bg-primary block h-full" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <b className="display-title text-[34px]">
          {done} of {total} done
        </b>
      </ScreenFooter>
    </div>
  );
}

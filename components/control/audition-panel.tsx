"use client";

import { Check, UserCheck, UserX } from "lucide-react";
import { RingFace } from "@/components/stage/countdown-ring";
import { Avatar } from "@/components/ui/avatar";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { onStage, type ArtistStatus } from "@/lib/battle/queue";
import { useCountdown } from "@/lib/hooks/use-countdown";
import {
  callNextArtist,
  markArtistAbsent,
  reinstateArtist,
  setLiveState,
  useLiveState,
  type AuditionMethod,
} from "@/lib/judge/live-state";
import { artists } from "@/lib/mock/judging";

const tone: Record<ArtistStatus, "neutral" | "success" | "gold" | "danger"> = {
  waiting: "neutral",
  stage: "gold",
  done: "success",
  absent: "danger",
};
const label: Record<ArtistStatus, string> = {
  waiting: "Waiting",
  stage: "On stage",
  done: "Done",
  absent: "Absent",
};
const methods: { key: AuditionMethod; label: string }[] = [
  { key: "pass_fail", label: "Pass / fail" },
  { key: "points", label: "Points" },
  { key: "rank", label: "Running rank" },
];

/**
 * AUD-1: artists perform one by one for a set time. The host calls the next artist with one tap;
 * an absent artist goes to the end of the queue and can be put back in line.
 */
export function AuditionPanel() {
  const live = useLiveState();
  const { audition } = live;
  const stageId = onStage(audition);
  const artist = artists.find((a) => a.id === stageId);
  const left = useCountdown(live.auditionEndsAt);
  const waiting = audition.order.filter((id) => audition.status[id] === "waiting").length;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="rounded-card bg-surface flex items-center gap-3 border p-3.5">
        {artist ? (
          <>
            <Avatar name={artist.name} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-muted text-[11px] font-bold tracking-wider">ON STAGE</p>
              <p className="display-title text-3xl">{artist.name}</p>
              <p className="text-muted text-xs">{artist.note}</p>
            </div>
            <RingFace
              left={left ?? live.auditionSeconds}
              total={live.auditionSeconds}
              className="relative size-20 shrink-0"
            />
          </>
        ) : (
          <p className="text-muted py-3 text-[13px]">
            {waiting ? "Nobody on stage. Call the next artist." : "Every artist has been called."}
          </p>
        )}
      </div>

      <Button block onClick={callNextArtist} disabled={!waiting && !artist}>
        <Check aria-hidden className="size-5" />
        {waiting ? "Call next artist" : "Finish auditions"}
      </Button>

      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        <div>
          <p className="text-muted mb-1.5 text-xs font-medium">Time per artist</p>
          <div className="flex gap-2">
            {[60, 180].map((s) => (
              <Chip
                key={s}
                selected={live.auditionSeconds === s}
                onClick={() => setLiveState({ auditionSeconds: s })}
              >
                {s / 60} min
              </Chip>
            ))}
          </div>
        </div>
        <div className="col-span-2">
          <p className="text-muted mb-1.5 text-xs font-medium">How judges decide</p>
          <div className="flex flex-wrap gap-2">
            {methods.map((m) => (
              <Chip
                key={m.key}
                selected={live.method === m.key}
                onClick={() => setLiveState({ method: m.key })}
              >
                {m.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <section aria-label="Queue">
        <h2 className="text-muted mb-1.5 text-[13px] font-semibold">Queue</h2>
        <ul className="flex flex-col gap-1.5">
          {audition.order.map((id, i) => {
            const a = artists.find((x) => x.id === id)!;
            const status = audition.status[id]!;
            return (
              <li
                key={id}
                className="rounded-control bg-surface flex min-h-14 items-center gap-2.5 border px-3"
              >
                <span className="text-muted w-5 text-xs">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{a.name}</span>
                  <span className="text-muted block text-[11px]">{a.note}</span>
                </span>
                <Pill tone={tone[status]}>{label[status]}</Pill>
                {(status === "waiting" || status === "stage") && (
                  <button
                    type="button"
                    aria-label={`Mark ${a.name} absent`}
                    onClick={() => markArtistAbsent(id)}
                    className="text-danger grid size-11 shrink-0 place-items-center"
                  >
                    <UserX aria-hidden className="size-5" />
                  </button>
                )}
                {status === "absent" && (
                  <button
                    type="button"
                    aria-label={`Put ${a.name} back in line`}
                    onClick={() => reinstateArtist(id)}
                    className="text-accent grid size-11 shrink-0 place-items-center"
                  >
                    <UserCheck aria-hidden className="size-5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-muted mt-2 text-xs">
          An absent artist moves to the end of the queue. Put them back in line if they turn up.
        </p>
      </section>
    </div>
  );
}

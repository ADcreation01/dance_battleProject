"use client";

import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Pill } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { callNextArtist, setLiveState, useLiveState, type Screen } from "@/lib/judge/live-state";
import { battles } from "@/lib/mock/judging";
import { setPreviewOnline, usePreviewServer } from "@/lib/offline/preview-server";

const screens: { key: Screen; label: string }[] = [
  { key: "waiting", label: "Waiting" },
  { key: "battle", label: "Battle vote" },
  { key: "timed", label: "Timed battle" },
  { key: "score", label: "Score sheet" },
  { key: "audition", label: "Audition" },
];

/**
 * Preview only. In the real app the organizer's control screen (step 3, later) sets all of this
 * and the judge never touches it. Remove before go-live.
 */
export function PreviewControls() {
  const [open, setOpen] = useState(false);
  const live = useLiveState();
  const server = usePreviewServer();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Preview controls"
        className="bg-surface-raised grid size-11 shrink-0 place-items-center rounded-full border border-dashed"
      >
        <SlidersHorizontal aria-hidden className="size-4.5" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Preview controls">
        <p className="mb-3 flex items-start gap-2 text-xs">
          <Pill tone="warning">Preview only</Pill>
          The organizer does this from the run-of-show screen. Judges never see it.
        </p>

        <h3 className="text-muted mb-1.5 text-xs font-medium">What the judge sees</h3>
        <div className="mb-4 flex flex-wrap gap-2">
          {screens.map((s) => (
            <Chip
              key={s.key}
              selected={live.screen === s.key}
              onClick={() => setLiveState({ screen: s.key })}
            >
              {s.label}
            </Chip>
          ))}
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setLiveState({ round: live.round + 1 })}
          >
            Next round ({live.round})
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setLiveState({ battleIndex: (live.battleIndex + 1) % battles.length, round: 1 })
            }
          >
            Next battle
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setLiveState({
                screen: "timed",
                timerEndsAt: Date.now() + live.timerTotal * 1000,
                timerPausedLeft: null,
              })
            }
          >
            Start {live.timerTotal}s clock
          </Button>
          <Button variant="secondary" size="sm" onClick={callNextArtist}>
            Call next artist
          </Button>
        </div>

        <h3 className="text-muted mb-1.5 text-xs font-medium">Audition decision</h3>
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              ["pass_fail", "Pass / fail"],
              ["points", "Points"],
              ["rank", "Running rank"],
            ] as const
          ).map(([key, label]) => (
            <Chip
              key={key}
              selected={live.method === key}
              onClick={() => setLiveState({ screen: "audition", method: key })}
            >
              {label}
            </Chip>
          ))}
        </div>

        <h3 className="text-muted mb-1.5 text-xs font-medium">Network</h3>
        <div className="mb-2 flex gap-2">
          <Chip selected={server.online} onClick={() => setPreviewOnline(true)}>
            Online
          </Chip>
          <Chip selected={!server.online} onClick={() => setPreviewOnline(false)}>
            Offline
          </Chip>
        </div>
        <p className="text-muted text-xs">
          Server has {server.received} saved · {server.duplicates} repeats ignored
        </p>
      </Sheet>
    </>
  );
}

"use client";

import { Chip } from "@/components/ui/chip";
import { Pill } from "@/components/ui/badge";
import { setLiveState, useLiveState, type Screen } from "@/lib/judge/live-state";
import { judgesOnline, scheduleToday } from "@/lib/mock/organizer";
import { hasSupabase } from "@/lib/supabase/env";
import { AuditionPanel } from "./audition-panel";
import { BattlePanel } from "./battle-panel";
import { LiveRunOfShow } from "./live-run-of-show";
import { TimedPanel } from "./timed-panel";
import { UpNext } from "./up-next";

const modes: { key: Screen; label: string }[] = [
  { key: "battle", label: "Battle" },
  { key: "timed", label: "Timed battle" },
  { key: "audition", label: "Audition" },
  { key: "score", label: "Solo stage" },
  { key: "waiting", label: "Break" },
];

/**
 * LIVE-1: the show, from one screen. What is chosen here is what every judge phone shows
 * (preview: open the judge screen in a second tab to watch it follow).
 */
export function RunOfShow({ eventId }: { eventId: string }) {
  return hasSupabase ? <LiveRunOfShow eventId={eventId} /> : <PreviewRunOfShow />;
}

function PreviewRunOfShow() {
  const live = useLiveState();
  // The break screen is a state of the battle panel, so it keeps that panel.
  const panel = live.screen === "waiting" ? "battle" : live.screen;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="display-title text-3xl">Run of show</h1>
          <p className="text-muted text-xs">
            What you pick shows on every judge phone. Preview: open the judge screen in a second tab
            to watch it follow.
          </p>
        </div>
        <Pill tone="success" dot>
          {judgesOnline.length} judges online
        </Pill>
      </div>

      <div
        role="group"
        aria-label="What is on"
        className="-mx-4.5 flex gap-2 overflow-x-auto px-4.5"
      >
        {modes.map((mode) => (
          <Chip
            key={mode.key}
            selected={live.screen === mode.key}
            onClick={() => setLiveState({ screen: mode.key })}
          >
            {mode.label}
          </Chip>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6">
        <div className="min-w-0">
          {panel === "battle" && <BattlePanel />}
          {panel === "timed" && <TimedPanel />}
          {panel === "audition" && <AuditionPanel />}
          {panel === "score" && (
            <div className="rounded-card bg-surface border p-4 text-[13px]">
              <p className="font-semibold">Solo Stage is on.</p>
              <p className="text-muted mt-1">
                Judges score each entry on their own phone and the next entry loads when they
                submit. Totals and penalties appear on the results screen.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-4 lg:mt-0">
          <UpNext />
          <section aria-label="Schedule">
            <h2 className="text-muted mb-1.5 text-[13px] font-semibold">Today</h2>
            <ul className="rounded-control bg-surface divide-y border">
              {scheduleToday.map((row) => (
                <li key={row.label} className="flex min-h-11 items-center gap-3 px-3 text-[13px]">
                  <span className="text-accent w-16 font-mono text-xs">{row.time}</span>
                  <span className="flex-1">{row.label}</span>
                  {"now" in row && <Pill tone="danger">NOW</Pill>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

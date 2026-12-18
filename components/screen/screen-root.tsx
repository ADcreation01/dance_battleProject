"use client";

import { useEffect, useState } from "react";
import { ROUND_SECONDS } from "@/lib/battle/round-clock";
import { ProjectorCanvas } from "@/components/stage/projector-canvas";
import { useOnline } from "@/lib/hooks/use-online";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { useLiveState } from "@/lib/judge/live-state";
import { battles } from "@/lib/mock/judging";
import { judgesOnline } from "@/lib/mock/organizer";
import { championData, upNextBattle } from "@/lib/mock/screen";
import { hasSupabase } from "@/lib/supabase/env";
import { LiveScreen } from "./live-screen";
import { projectorView, viewKeys, viewLabels, type ProjectorView } from "@/lib/screen/view";
import { onStage, type AuditionQueue } from "@/lib/battle/queue";
import { artists } from "@/lib/mock/judging";
import { AuditionView, type AuditionShow } from "./audition-view";
import { BattleView } from "./battle-view";
import { ChampionView } from "./champion-view";
import { TimedView } from "./timed-view";
import { WaitingView } from "./waiting-view";
import { cn } from "@/lib/utils";

/**
 * LIVE-2, LIVE-3: the projector. No login, public data only. It follows the organizer's run of
 * show; if the network drops it keeps showing the last update and says so.
 */
export function ScreenRoot(props: {
  eventId: string;
  eventName: string;
  venue: string;
  /** Where to follow on a phone, shown in the footer. */
  follow: string;
}) {
  return hasSupabase ? <LiveScreen {...props} /> : <PreviewScreen {...props} />;
}

/** Preview only: the sample queue as the audition view shows it, with the running order. */
function sampleAudition(queue: AuditionQueue): AuditionShow {
  const number = (id: string) => String(queue.order.indexOf(id) + 1).padStart(2, "0");
  const person = (id: string) => artists.find((a) => a.id === id);
  const stageId = onStage(queue);
  const current = stageId ? person(stageId) : undefined;
  const done = queue.order.filter((id) => queue.status[id] === "done").length;
  return {
    current:
      current && stageId
        ? { name: current.name, note: current.note, number: number(stageId) }
        : null,
    next: queue.order
      .filter((id) => queue.status[id] === "waiting")
      .slice(0, 4)
      .map((id) => ({ number: number(id), name: person(id)?.name ?? "" })),
    progress: { done, total: queue.order.length },
    idle: {
      title: done > 0 ? "That's everyone" : "Auditions start soon",
      note:
        done > 0
          ? "Results will be announced by the organizer."
          : "The host will call the first artist.",
    },
    total: queue.order.length,
  };
}

function PreviewScreen({
  eventName,
  venue,
  follow,
}: {
  eventName: string;
  venue: string;
  follow: string;
}) {
  const live = useLiveState();
  const online = useOnline();
  const [pinned, setPinned] = useState<ProjectorView | null>(null);
  useWakeLock();

  const battle = battles[live.battleIndex % battles.length]!;
  const roundLeft = useCountdown(live.timerEndsAt);
  const auditionLeft = useCountdown(live.auditionEndsAt);
  const view = projectorView(live.screen, pinned);

  // Preview: pin a view from the laptop keyboard. 0 or Escape follows the run of show again.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key in viewKeys) setPinned(viewKeys[event.key] ?? null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const started = live.timerEndsAt !== null || live.timerPausedLeft !== null;
  const clock = live.timerPausedLeft ?? roundLeft;

  return (
    <>
      <ProjectorCanvas>
        {view === "battle" && (
          <BattleView
            eventName={eventName}
            battle={battle}
            round={live.round}
            left={started ? (clock ?? 0) : ROUND_SECONDS}
            total={started ? live.timerTotal : ROUND_SECONDS}
            results={live.results}
            judges={judgesOnline.map((judge, index) => ({
              name: judge.name,
              vote: live.revealed?.round === live.round ? live.revealed.votes[index] : undefined,
            }))}
            shown={live.revealed?.round === live.round}
            upNext={upNextBattle}
            follow={follow}
          />
        )}
        {view === "timed" && (
          <TimedView
            eventName={eventName}
            battle={battle}
            left={started ? (clock ?? 0) : null}
            total={live.timerTotal}
            turnSeconds={live.turnSeconds}
            paused={live.timerPausedLeft !== null}
          />
        )}
        {view === "audition" && (
          <AuditionView
            eventName={eventName}
            category="Open auditions"
            show={sampleAudition(live.audition)}
            left={auditionLeft ?? live.auditionSeconds}
            seconds={live.auditionSeconds}
            follow={follow}
          />
        )}
        {view === "champion" && (
          <ChampionView eventName={eventName} data={championData} follow={follow} />
        )}
        {view === "waiting" && (
          <WaitingView eventName={eventName} venue={venue} follow={follow} upNext={upNextBattle} />
        )}
        {!online && (
          <p
            role="status"
            className="bg-warning text-warning-foreground absolute top-3 left-1/2 z-30 -translate-x-1/2 rounded-full px-6 py-2 text-[22px] font-bold"
          >
            Offline · showing the last update
          </p>
        )}
      </ProjectorCanvas>

      {/* Preview only: stand-in for the control screen, so the views can be checked from one laptop. */}
      <nav
        aria-label="Preview: pick a view"
        className="bg-surface/90 fixed right-3 bottom-28 z-50 flex items-center gap-1 rounded-full border p-1 text-xs opacity-30 transition-opacity hover:opacity-100 focus-within:opacity-100"
      >
        <span className="text-muted px-2">Preview · keys 1–5, 0 follows show</span>
        {(["battle", "timed", "audition", "champion", "waiting"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setPinned(v)}
            className={cn(
              "h-8 rounded-full px-3 font-medium",
              view === v && "bg-primary text-primary-foreground",
            )}
          >
            {viewLabels[v]}
          </button>
        ))}
        <button type="button" onClick={() => setPinned(null)} className="h-8 rounded-full px-3">
          Follow
        </button>
      </nav>
    </>
  );
}

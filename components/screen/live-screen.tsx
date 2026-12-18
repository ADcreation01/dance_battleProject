"use client";

import { ROUND_SECONDS } from "@/lib/battle/round-clock";
import { ProjectorCanvas } from "@/components/stage/projector-canvas";
import { useScreenLive } from "@/lib/data/screen-live";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { useOnline } from "@/lib/hooks/use-online";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { roundClockLeft } from "@/lib/screen/view";
import { BattleView } from "./battle-view";
import { AuditionView } from "./audition-view";
import { ChampionView } from "./champion-view";
import { SoloView } from "./solo-view";
import { TimedView } from "./timed-view";
import { WaitingView } from "./waiting-view";

/**
 * LIVE-2 on the database: follows live_state with no login. Battles, timed battles and the bracket
 * with its champion are live. Auditions and solo stage still show the waiting card until wired. If the network drops it keeps the last picture and says so.
 */
export function LiveScreen({
  eventId,
  eventName,
  venue,
  follow,
}: {
  eventId: string;
  eventName: string;
  venue: string;
  follow: string;
}) {
  useWakeLock();
  const live = useScreenLive(eventId);
  const online = useOnline();
  const data = live.status === "ready" ? live.data : null;
  const view = data?.view ?? null;
  const clock = useCountdown(view?.timerEndsAt ?? null);

  const battle = view?.battle ?? null;
  const on = view && battle && view.open;
  const decided = view && battle && !view.open && data?.winner;
  const started = view ? view.timerEndsAt !== null || view.timerPausedLeft !== null : false;
  const roundLeft = roundClockLeft({
    open: !!on,
    started,
    revealed: data?.revealed != null,
    pausedLeft: view?.timerPausedLeft ?? null,
    counted: clock,
  });

  const bracket = view?.screen === "results" ? (data?.bracket ?? null) : null;
  const stage = !bracket && view && data?.stage?.mode === view.screen ? data.stage : null;
  const stageClock = useCountdown(view?.timerEndsAt ?? null);

  return (
    <ProjectorCanvas>
      {bracket && <ChampionView eventName={eventName} data={bracket} follow={follow} />}
      {stage?.mode === "audition" && (
        <AuditionView
          eventName={eventName}
          category={stage.category}
          show={{
            current: stage.onStage,
            next: null,
            progress: null,
            idle: {
              title: "Next artist coming up",
              note: "The host will call the next artist.",
            },
            total: stage.total,
          }}
          left={stage.onStage && view?.timerEndsAt ? stageClock : null}
          seconds={stage.seconds}
          follow={follow}
        />
      )}
      {stage?.mode === "score" && <SoloView eventName={eventName} show={stage} follow={follow} />}
      {!bracket && data && view && battle && (on || decided) && view.screen === "battle" && (
        <BattleView
          eventName={eventName}
          battle={battle}
          round={view.round}
          // The round clock runs only while the round is open; otherwise the ring says VS.
          left={roundLeft}
          total={ROUND_SECONDS}
          results={data.results}
          judges={(data.revealed ?? []).map((v) => ({ name: v.name, vote: v.vote }))}
          shown={data.revealed !== null}
          winner={data.winner}
          upNext={data.upNext}
          follow={follow}
        />
      )}
      {!bracket && data && view && battle && on && view.screen === "timed" && (
        <TimedView
          eventName={eventName}
          battle={battle}
          left={started ? (view.timerPausedLeft ?? clock ?? 0) : null}
          total={view.timerTotal}
          turnSeconds={view.turnSeconds}
          paused={view.timerPausedLeft !== null}
        />
      )}
      {!bracket &&
        !stage &&
        !(
          data &&
          view &&
          battle &&
          ((on && (view.screen === "battle" || view.screen === "timed")) ||
            (decided && view.screen === "battle"))
        ) && (
          <WaitingView
            eventName={eventName}
            venue={venue}
            follow={follow}
            upNext={data?.upNext ?? null}
          />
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
  );
}

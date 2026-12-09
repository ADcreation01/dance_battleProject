"use client";

import { ProjectorCanvas } from "@/components/stage/projector-canvas";
import { useScreenLive } from "@/lib/data/screen-live";
import { useCountdown } from "@/lib/hooks/use-countdown";
import { useOnline } from "@/lib/hooks/use-online";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { BattleView } from "./battle-view";
import { TimedView } from "./timed-view";
import { WaitingView } from "./waiting-view";

/**
 * LIVE-2 on the database: follows live_state with no login. Battles and timed battles are live.
 * Auditions, solo stage and the bracket picture still show the waiting card until their data is
 * wired. If the network drops it keeps the last picture and says so.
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

  return (
    <ProjectorCanvas>
      {data && view && battle && (on || decided) && view.screen === "battle" && (
        <BattleView
          eventName={eventName}
          battle={battle}
          round={view.round}
          // The round clock is not part of the database show yet: the ring only says VS.
          left={null}
          total={view.timerTotal}
          results={data.results}
          judges={(data.revealed ?? []).map((v) => ({ name: v.name, vote: v.vote }))}
          shown={data.revealed !== null}
          winner={data.winner}
          upNext={data.upNext}
          follow={follow}
        />
      )}
      {data && view && battle && on && view.screen === "timed" && (
        <TimedView
          eventName={eventName}
          battle={battle}
          left={started ? (view.timerPausedLeft ?? clock ?? 0) : null}
          total={view.timerTotal}
          turnSeconds={view.turnSeconds}
          paused={view.timerPausedLeft !== null}
        />
      )}
      {!(
        data &&
        view &&
        battle &&
        ((on && (view.screen === "battle" || view.screen === "timed")) ||
          (decided && view.screen === "battle"))
      ) && <WaitingView eventName={eventName} venue={venue} />}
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

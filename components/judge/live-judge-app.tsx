"use client";

import { useSession } from "@/lib/auth/session";
import { useJudgeLive } from "@/lib/data/judge-live";
import { useJudgeStage } from "@/lib/data/stage-live";
import { useTeamEvent } from "@/lib/data/team-event";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { useOutbox } from "@/lib/offline/judge-outbox";
import { AuditionScreen } from "./audition-screen";
import { BattleVote } from "./battle-vote";
import { ScoreSheet } from "./score-sheet";
import { SyncDot } from "./sync-dot";
import { TimedBattle } from "./timed-battle";
import { WaitingScreen } from "./waiting-screen";

const note = (text: string) => (
  <p role="status" className="text-muted m-auto max-w-64 text-center text-[13px]">
    {text}
  </p>
);

/**
 * JDG-2 on the database: one screen that follows `live_state`. Battle votes, solo-stage score
 * sheets and auditions all run on it; the judge never navigates.
 */
export function LiveJudgeApp({ eventId }: { eventId: string }) {
  useWakeLock();
  const { outbox, queued, online } = useOutbox();
  const live = useJudgeLive(eventId);
  const team = useTeamEvent(eventId);
  const { session } = useSession();

  const eventName = team.status === "ready" ? team.event.name : "Judging";
  const view = live.status === "ready" ? live.view : null;
  const battle = view?.battle ?? null;
  const voting = view && battle && view.open;
  const onStage = view?.screen === "score" || view?.screen === "audition";
  const stage = useJudgeStage(onStage ? view.categoryId : null, session?.userId ?? null);
  const stageData = stage.status === "ready" ? stage.data : null;

  const title =
    view?.screen === "battle" || view?.screen === "timed"
      ? (battle?.label ?? eventName)
      : onStage && stageData
        ? stageData.categoryName
        : eventName;

  function stageScreen() {
    if (stage.status === "loading") return note("Loading…");
    if (stage.status === "error") return note("Cannot reach the show. Your phone keeps trying.");
    if (!stageData) return <WaitingScreen />;
    if (!stageData.open) return <WaitingScreen />;
    if (view?.screen === "score") {
      if (stageData.criteria.length === 0) {
        return note("This category has no score sheet yet. Ask the organizer to set the criteria.");
      }
      return (
        <ScoreSheet
          key={stageData.stageId}
          outbox={outbox}
          stageId={stageData.stageId}
          criteria={stageData.criteria}
          doneIds={stageData.scored}
          entries={stageData.artists.map((a) => ({ id: a.id, name: a.name, note: a.note }))}
        />
      );
    }
    return (
      <AuditionScreen
        key={stageData.stageId}
        outbox={outbox}
        stageId={stageData.stageId}
        queue={stageData.queue}
        artists={stageData.artists}
        endsAt={view?.timerEndsAt ?? null}
        seconds={stageData.seconds}
        method={stageData.method}
        mine={stageData.decisions}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <header className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-[15px] leading-tight font-bold">{title}</h1>
          <p className="text-muted truncate text-xs">Judge · {session?.name ?? "Judge"}</p>
        </div>
        <SyncDot queued={queued} online={online} />
      </header>

      <main className="flex flex-1 flex-col">
        {live.status === "loading" && note("Loading the show…")}
        {live.status === "error" &&
          note("Cannot reach the show. Your phone keeps trying; votes you made are saved on it.")}
        {view && onStage && stageScreen()}
        {view && !onStage && !(voting && (view.screen === "battle" || view.screen === "timed")) && (
          <WaitingScreen next={battle ? `${battle.a.name} vs ${battle.b.name}` : undefined} />
        )}
        {voting && view.screen === "battle" && (
          <BattleVote
            key={battle.id}
            battle={battle}
            round={view.round}
            rounds={battle.rounds}
            outbox={outbox}
          />
        )}
        {voting && view.screen === "timed" && (
          <TimedBattle
            key={battle.id}
            battle={battle}
            endsAt={view.timerEndsAt}
            pausedLeft={view.timerPausedLeft}
            total={view.timerTotal}
            turnSeconds={view.turnSeconds}
            outbox={outbox}
            round={view.round}
          />
        )}
      </main>
    </div>
  );
}

"use client";

import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { useLiveState } from "@/lib/judge/live-state";
import { artists, battles, judgeEvent, soloCriteria, soloEntries } from "@/lib/mock/judging";
import { useOutbox } from "@/lib/offline/judge-outbox";
import { useSession } from "@/lib/auth/session";
import { hasSupabase } from "@/lib/supabase/env";
import { AuditionScreen } from "./audition-screen";
import { BattleVote } from "./battle-vote";
import { LiveJudgeApp } from "./live-judge-app";
import { PreviewControls } from "./preview-controls";
import { ScoreSheet } from "./score-sheet";
import { SyncDot } from "./sync-dot";
import { TimedBattle } from "./timed-battle";
import { WaitingScreen } from "./waiting-screen";

/**
 * JDG-2: one screen that follows what the organizer sets. There is no menu and no back button:
 * the judge never navigates.
 */
export function JudgeApp({ eventId }: { eventId: string }) {
  return hasSupabase ? <LiveJudgeApp eventId={eventId} /> : <PreviewJudgeApp />;
}

function PreviewJudgeApp() {
  useWakeLock();
  const { outbox, queued, online } = useOutbox();
  const live = useLiveState();
  const { session } = useSession();

  const battle = battles[live.battleIndex % battles.length]!;
  const title =
    live.screen === "score"
      ? "Solo Stage"
      : live.screen === "audition"
        ? "Open Auditions"
        : live.screen === "waiting"
          ? judgeEvent.name
          : battle.label;

  return (
    <div className="flex flex-1 flex-col gap-3">
      <header className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-[15px] leading-tight font-bold">{title}</h1>
          <p className="text-muted truncate text-xs">
            Judge {judgeEvent.judgeNumber} of {judgeEvent.judgeCount} · {session?.name ?? "Judge"}
          </p>
        </div>
        <SyncDot queued={queued} online={online} />
        <PreviewControls />
      </header>

      <main className="flex flex-1 flex-col">
        {live.screen === "waiting" && (
          <WaitingScreen next={`${battle.a.name} vs ${battle.b.name}`} />
        )}
        {live.screen === "battle" && (
          <BattleVote
            key={battle.id}
            battle={battle}
            round={live.round}
            rounds={battle.rounds}
            outbox={outbox}
          />
        )}
        {live.screen === "timed" && (
          <TimedBattle
            battle={battle}
            endsAt={live.timerEndsAt}
            pausedLeft={live.timerPausedLeft}
            total={live.timerTotal}
            turnSeconds={live.turnSeconds}
            outbox={outbox}
          />
        )}
        {live.screen === "score" && (
          <ScoreSheet
            outbox={outbox}
            entries={soloEntries}
            criteria={soloCriteria}
            stageId="preview"
          />
        )}
        {live.screen === "audition" && (
          <AuditionScreen
            queue={live.audition}
            endsAt={live.auditionEndsAt}
            seconds={live.auditionSeconds}
            method={live.method}
            outbox={outbox}
            artists={artists}
            stageId="preview"
          />
        )}
      </main>
    </div>
  );
}

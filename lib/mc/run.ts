// LIVE-5: the MC page. Turns what the database says about an event into one list in running order
// and into the single move the "Complete and go next" button makes. Free of Supabase and React so it
// can be tested with plain objects; the page maps rows into these types and runs the steps.

export type McSide = { id: string | null; name: string };

export type McCategory = { id: string; name: string; position: number };

/** `mode` follows the category's format: bracket formats run battles, auditions run a queue. */
export type McStage = {
  id: string;
  categoryId: string;
  mode: "bracket" | "audition" | "solo";
  position: number;
  status: "pending" | "live" | "done";
};

export type McBattle = {
  id: string;
  stageId: string;
  slot: number;
  a: McSide;
  b: McSide;
  rounds: number;
  round: number;
  status: "pending" | "live" | "decided";
  /** The round is closed and its votes are shown. */
  revealed: boolean;
  winnerId: string | null;
  walkover: boolean;
  /** Rounds each side has won, for the result line of a finished battle. */
  won?: { a: number; b: number };
  /** Who took the current round, once it is closed. */
  roundResult?: "a" | "b" | "tie";
  /** Extension rounds allowed after the planned rounds (the category's `max_extensions`). */
  maxExtensions: number;
};

export type McArtist = {
  entryId: string;
  name: string;
  status: "waiting" | "on_stage" | "done" | "absent";
};

/** How far the judges are with an open solo stage (`stage_progress`): counts, never scores. */
export type McScoring = {
  judges: number;
  judgesDone: number;
  sheetsIn: number;
  sheetsExpected: number;
};

export type McLive = {
  screen: string;
  battleId: string | null;
  categoryId: string | null;
  entryId: string | null;
};

export type McInput = {
  categories: readonly McCategory[];
  stages: readonly McStage[];
  battles: readonly McBattle[];
  /** The running order of each audition or solo stage, by stage id. */
  artists: Readonly<Record<string, readonly McArtist[]>>;
  live: McLive;
  /** Judges who have voted in the open round, and how many judges there are. */
  progress: { votesIn: number; judges: number } | null;
  /** By stage id, for the solo stages that are open for scoring. */
  scoring?: Readonly<Record<string, McScoring>>;
};

// ---------------------------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------------------------

export type RunStatus = "done" | "now" | "next" | "later" | "absent";

export type RunRow = {
  key: string;
  kind: "battle" | "artist";
  title: string;
  detail: string;
  status: RunStatus;
};

export type RunSection = {
  stageId: string;
  categoryName: string;
  mode: McStage["mode"];
  title: string;
  status: Exclude<RunStatus, "absent">;
  rows: RunRow[];
};

const modeWord: Record<McStage["mode"], string> = {
  bracket: "Battles",
  audition: "Audition",
  solo: "Solo stage",
};

/** "Raze beat Kai 2–1", "Raze beat Kai by walkover (W/O)", or "Raze won" when no tally is known. */
export function resultLine(b: McBattle): string {
  if (!b.winnerId) return "";
  const aWon = b.winnerId === b.a.id;
  const winner = aWon ? b.a : b.b;
  const loser = aWon ? b.b : b.a;
  if (b.walkover) return `${winner.name} through by walkover (W/O)`;
  // A winner named by hand has no round tally to show.
  if (!b.won || b.won.a + b.won.b === 0) return `${winner.name} won`;
  const high = aWon ? b.won.a : b.won.b;
  const low = aWon ? b.won.b : b.won.a;
  return `${winner.name} beat ${loser.name} ${high}–${low}`;
}

const known = (b: McBattle) => b.a.id !== null && b.b.id !== null;

/** What the host is told about a battle that is on. */
function battleNow(b: McBattle, progress: McInput["progress"]): string {
  if (!b.revealed) {
    const votes = progress ? ` · ${progress.votesIn} of ${progress.judges} judges in` : "";
    return `Round ${b.round} of ${b.rounds}${votes}`;
  }
  return roundLine(b);
}

/** "Round 1 to Raze · score 1–0". The score reads in the same order as the two names above it. */
function roundLine(b: McBattle): string {
  if (!b.roundResult) return `Round ${b.round} shown`;
  const who =
    b.roundResult === "tie"
      ? `Round ${b.round} is level`
      : `Round ${b.round} to ${b.roundResult === "a" ? b.a.name : b.b.name}`;
  return b.won ? `${who} · score ${b.won.a}–${b.won.b}` : who;
}

/** Stages in the order the show runs them: the event setup's category order, then stage order. */
export function orderedStages(input: Pick<McInput, "categories" | "stages">): McStage[] {
  const position = new Map(input.categories.map((c) => [c.id, c.position]));
  const name = new Map(input.categories.map((c) => [c.id, c.name]));
  return input.stages
    .filter((s) => position.has(s.categoryId))
    .sort(
      (x, y) =>
        (position.get(x.categoryId) ?? 0) - (position.get(y.categoryId) ?? 0) ||
        (name.get(x.categoryId) ?? "").localeCompare(name.get(y.categoryId) ?? "") ||
        x.position - y.position,
    );
}

export function buildRun(input: McInput): RunSection[] {
  const name = new Map(input.categories.map((c) => [c.id, c.name]));
  const sections: RunSection[] = orderedStages(input).map((stage) => {
    const categoryName = name.get(stage.categoryId) ?? "Category";
    const stageDone = stage.status === "done";
    let rows: RunRow[];

    if (stage.mode === "bracket") {
      rows = input.battles
        .filter((b) => b.stageId === stage.id)
        .sort((x, y) => x.slot - y.slot)
        .map((b) => ({
          key: b.id,
          kind: "battle" as const,
          title: `${b.a.name} vs ${b.b.name}`,
          detail:
            b.status === "decided"
              ? resultLine(b)
              : b.status === "live"
                ? battleNow(b, b.id === input.live.battleId ? input.progress : null)
                : known(b)
                  ? "Waiting to start"
                  : "Waiting for earlier battles",
          status: b.status === "decided" ? "done" : b.status === "live" ? "now" : "later",
        }));
    } else {
      rows = (input.artists[stage.id] ?? []).map((a) => ({
        key: a.entryId,
        kind: "artist" as const,
        title: a.name,
        detail:
          a.status === "on_stage"
            ? "On stage"
            : a.status === "absent"
              ? "Absent"
              : a.status === "done" || (stage.mode === "solo" && stageDone)
                ? "Done"
                : stage.mode === "solo" && stage.status === "live"
                  ? "Being scored"
                  : "Waiting",
        // A solo stage is scored on the judges' phones in any order, so it has no per-artist state.
        status:
          stageDone && stage.mode === "solo"
            ? "done"
            : a.status === "on_stage"
              ? "now"
              : a.status === "done"
                ? "done"
                : a.status === "absent"
                  ? "absent"
                  : "later",
      }));
    }

    const live = rows.some((r) => r.status === "now") || (stage.status === "live" && !stageDone);
    const finished =
      stageDone ||
      (rows.length > 0 && rows.every((r) => r.status === "done" || r.status === "absent"));
    return {
      stageId: stage.id,
      categoryName,
      mode: stage.mode,
      title: `${categoryName} · ${modeWord[stage.mode]}`,
      status: finished ? "done" : live ? "now" : "later",
      rows,
    };
  });

  // The first thing that has not run and can start is "next": the row the button would start.
  const target = nextStart(input);
  if (target) {
    const section = sections.find((s) => s.stageId === target.stageId);
    if (section) {
      if (section.status === "later") section.status = "next";
      const row = section.rows.find((r) => r.key === target.rowKey);
      if (row) row.status = "next";
    }
  } else {
    // Something is on: the next thing is the first row after it that has not run.
    const flat = sections.flatMap((section) => section.rows.map((row) => ({ section, row })));
    const nowAt = flat.findLastIndex(({ row }) => row.status === "now");
    const lastOfNow = sections.findLast((s) => s.status === "now")?.rows.at(-1);
    const from = nowAt >= 0 ? nowAt : flat.findIndex(({ row }) => row === lastOfNow);
    const after = from >= 0 ? flat.slice(from + 1).find(({ row }) => row.status === "later") : null;
    if (after) {
      after.row.status = "next";
      if (after.section.status === "later") after.section.status = "next";
    }
  }
  return sections;
}

// ---------------------------------------------------------------------------------------------
// The "On now" card
// ---------------------------------------------------------------------------------------------

export type OnNow = { heading: string; title: string; detail: string };

/** Where the judges are with an open solo stage, in words. */
export function scoringLine(p: McScoring | undefined): string {
  if (!p) return "Judges score on their phones.";
  if (p.judges === 0) return "This event has no judge yet.";
  if (p.sheetsExpected === 0) return "Nobody is entered to score.";
  if (p.judgesDone >= p.judges) {
    return p.judges === 1
      ? "The judge has scored everyone."
      : `All ${p.judges} judges have scored.`;
  }
  return `${p.judgesDone} of ${p.judges} judges finished · ${p.sheetsIn} of ${p.sheetsExpected} score sheets in.`;
}

/** What the card at the top says, from the list and what the database knows. */
export function onNow(input: McInput, run: readonly RunSection[]): OnNow {
  const section = run.find((s) => s.status === "now");
  if (section) {
    const heading = `On now · ${section.title}`;
    const row = section.rows.find((r) => r.status === "now");
    if (row) return { heading, title: row.title, detail: row.detail };
    const open = input.stages.find((s) => s.id === section.stageId);
    // A solo stage has no one artist "on": while it is open, the judges are scoring all of them.
    if (open?.mode === "solo" && open.status === "live") {
      return { heading, title: "Scoring is open", detail: scoringLine(input.scoring?.[open.id]) };
    }
    return { heading, title: "Between items", detail: "Open and waiting for the next one." };
  }
  const heading = "On now";
  if (run.length > 0 && run.every((s) => s.status === "done")) {
    return { heading, title: "Show finished", detail: "Everything on the run of show is done." };
  }
  if (run.some((s) => s.status === "done" || s.rows.some((r) => r.status === "done"))) {
    return { heading, title: "Between items", detail: "The next one has not started yet." };
  }
  return { heading, title: "Nothing yet", detail: "The show has not started." };
}

// ---------------------------------------------------------------------------------------------
// The button
// ---------------------------------------------------------------------------------------------

/** One call to the database functions the control screen already uses. */
export type McStep =
  | { rpc: "start_battle"; battle: string }
  | { rpc: "close_round"; battle: string }
  | { rpc: "next_round"; battle: string }
  | { rpc: "decide_battle"; battle: string; winner: string }
  | { rpc: "call_next_audition"; stage: string }
  | { rpc: "open_stage"; stage: string; mode: "audition" | "score"; category: string }
  | { rpc: "close_stage"; stage: string }
  | { rpc: "mark_no_show"; entry: string }
  | { rpc: "mark_absent"; entry: string };

export type McMove =
  /** Run the steps, in order, after the 3 s undo bar. `undo` is what that bar says will happen. */
  | { kind: "go"; label: string; hint: string; undo: string; steps: McStep[] }
  /** The show cannot move yet. `reveal` is the way out when a judge has left. */
  | { kind: "wait"; label: string; hint: string; reveal?: McStep[] }
  /** Only a person can say who won: the extension rounds are used up. */
  | { kind: "pick"; label: string; hint: string; battle: string; sides: [McSide, McSide] }
  | { kind: "end"; label: string; hint: string };

type Target = { stageId: string; rowKey: string; steps: McStep[]; label: string };

/**
 * The first stage item that has not run and can be put on now. `skip` is the stage the host is
 * finishing, which must not be offered as the thing to go to.
 */
function nextStart(input: McInput, skip?: string): Target | null {
  for (const stage of orderedStages(input)) {
    if (stage.status === "done" || stage.id === skip) continue;
    if (stage.mode === "bracket") {
      const battles = input.battles
        .filter((b) => b.stageId === stage.id)
        .sort((x, y) => x.slot - y.slot);
      // Earlier battles must be decided first: the bracket fills in as winners advance.
      const pending = battles.find((b) => b.status !== "decided");
      if (!pending) continue;
      if (pending.status === "live") return null;
      if (!known(pending)) return null;
      return {
        stageId: stage.id,
        rowKey: pending.id,
        label: `Start ${pending.a.name} vs ${pending.b.name}`,
        steps: [{ rpc: "start_battle", battle: pending.id }],
      };
    }
    const artists = input.artists[stage.id] ?? [];
    if (stage.mode === "audition") {
      const first = artists.find((a) => a.status === "waiting");
      if (!first) {
        // Nothing left to call: an empty or finished audition is closed by the move that finishes it.
        if (stage.status === "live") return null;
        continue;
      }
      return {
        stageId: stage.id,
        rowKey: first.entryId,
        label: `Start ${first.name}`,
        steps: [{ rpc: "call_next_audition", stage: stage.id }],
      };
    }
    // An open solo stage is already on: judges are scoring it, so it is not the next thing.
    if (artists.length === 0 || stage.status !== "pending") continue;
    return {
      stageId: stage.id,
      rowKey: artists[0].entryId,
      label: "Open scoring",
      steps: [{ rpc: "open_stage", stage: stage.id, mode: "score", category: stage.categoryId }],
    };
  }
  return null;
}

const close = (stage: string): McStep => ({ rpc: "close_stage", stage });

/** What "Complete and go next" does right now, for any format. It never picks a winner itself. */
export function nextMove(input: McInput): McMove {
  const stages = orderedStages(input);
  const onBattle = input.battles.find((b) => b.id === input.live.battleId) ?? null;
  const target = nextStart(input);
  const thenTarget = (finishing: string) => nextStart(input, finishing);
  const then = (finishing: string, steps: McStep[]) => {
    const t = thenTarget(finishing);
    return t ? [...steps, ...t.steps] : steps;
  };
  const after = (finishing: string) => {
    const t = thenTarget(finishing);
    return t ? `Then: ${t.label}.` : "That is the end of the show.";
  };
  /** "Close scoring, then start Mia": a move that finishes one thing may also start the next. */
  const andThen = (finishing: string, what: string) => {
    const t = thenTarget(finishing);
    return t ? `${what}, then ${t.label.charAt(0).toLowerCase()}${t.label.slice(1)}` : what;
  };

  // 1. A battle is on.
  if (onBattle && onBattle.status === "live") {
    const p = input.progress;
    if (!onBattle.revealed) {
      return {
        kind: "wait",
        label: "Waiting for judges",
        hint: p ? `${p.votesIn} of ${p.judges} judges have voted.` : "Votes are coming in.",
        // A judge who left would hold the show for ever: the host can show the votes that are in.
        reveal: [{ rpc: "close_round", battle: onBattle.id }],
      };
    }
    const limit = onBattle.rounds + onBattle.maxExtensions;
    if (onBattle.round >= limit) {
      return {
        kind: "pick",
        label: "Pick the winner",
        hint: "The extension rounds are used up. Pick who goes through.",
        battle: onBattle.id,
        sides: [onBattle.a, onBattle.b],
      };
    }
    const extra = onBattle.round >= onBattle.rounds;
    return {
      kind: "go",
      label: extra ? "Extension round" : "Next round",
      hint: extra ? "The judges were level." : `Round ${onBattle.round + 1} of ${onBattle.rounds}.`,
      undo: extra ? "Starting an extension round" : `Starting round ${onBattle.round + 1}`,
      steps: [{ rpc: "next_round", battle: onBattle.id }],
    };
  }

  // 2. An audition or a solo stage is open.
  const open = stages.find(
    (s) => s.status === "live" && s.mode !== "bracket" && s.categoryId === input.live.categoryId,
  );
  if (open && open.mode === "audition") {
    const artists = input.artists[open.id] ?? [];
    const onStage = artists.find((a) => a.status === "on_stage");
    const waiting = artists.find((a) => a.status === "waiting");
    if (waiting) {
      return {
        kind: "go",
        label: onStage ? "Done, next artist" : "Call first artist",
        hint: `Up next: ${waiting.name}.`,
        undo: `Calling ${waiting.name}`,
        steps: [{ rpc: "call_next_audition", stage: open.id }],
      };
    }
    return {
      kind: "go",
      label: "Finish audition",
      undo: andThen(open.id, "Finish audition"),
      hint: `${onStage ? `${onStage.name} is the last artist. ` : ""}${after(open.id)}`,
      steps: then(
        open.id,
        onStage
          ? [{ rpc: "call_next_audition", stage: open.id }, close(open.id)]
          : [close(open.id)],
      ),
    };
  }
  if (open && open.mode === "solo") {
    return {
      kind: "go",
      label: "Close scoring",
      undo: andThen(open.id, "Close scoring"),
      hint: `${scoringLine(input.scoring?.[open.id])} ${after(open.id)}`,
      steps: then(open.id, [close(open.id)]),
    };
  }

  // 3. Nothing is on: put the next item on, or say the show is over.
  if (target) {
    const decided = onBattle && onBattle.status === "decided" ? resultLine(onBattle) : "";
    return {
      kind: "go",
      label: "Go next",
      undo: target.label,
      hint: `${decided ? `${decided}. ` : ""}${target.label}.`,
      steps: target.steps,
    };
  }
  const waitingOnBracket = input.battles.some((b) => b.status === "pending");
  if (waitingOnBracket) {
    return {
      kind: "wait",
      label: "Waiting",
      hint: "The next battle is not ready yet. Check the bracket.",
    };
  }
  return { kind: "end", label: "Show finished", hint: "Everything on the run of show is done." };
}

/** A way out when somebody did not turn up: the label says who, the steps put it right. */
export type McAbsence = { label: string; steps: McStep[] };

/**
 * Who can be marked as missing right now: either side of the battle that is on or next, or the
 * artist on stage in an open audition (who is then replaced by the next one).
 */
export function absences(input: McInput): McAbsence[] {
  const onBattle = input.battles.find((b) => b.id === input.live.battleId) ?? null;
  const stages = orderedStages(input);
  const open = stages.find(
    (s) => s.status === "live" && s.mode === "audition" && s.categoryId === input.live.categoryId,
  );
  if (open) {
    const onStage = (input.artists[open.id] ?? []).find((a) => a.status === "on_stage");
    if (!onStage) return [];
    const hasNext = (input.artists[open.id] ?? []).some((a) => a.status === "waiting");
    return [
      {
        label: `${onStage.name} is absent`,
        steps: [
          { rpc: "mark_absent", entry: onStage.entryId },
          ...(hasNext ? [{ rpc: "call_next_audition", stage: open.id } as const] : []),
        ],
      },
    ];
  }
  const battle =
    onBattle && onBattle.status === "live"
      ? onBattle
      : input.battles.find((b) => b.id === nextStart(input)?.rowKey);
  if (!battle) return [];
  return [battle.a, battle.b]
    .filter((side): side is McSide & { id: string } => side.id !== null)
    .map((side) => ({
      label: `${side.name} did not turn up`,
      steps: [{ rpc: "mark_no_show", entry: side.id }],
    }));
}

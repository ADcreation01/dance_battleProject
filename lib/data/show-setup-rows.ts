// What the organizer sets up before the show (BAT-2, STG-1, AUD-1): which categories need a stage,
// who can go into a bracket and how the first round is paired. Free of Supabase so it can be tested.

export type StageKind = "bracket" | "final" | "prelim";

/** The same mapping as the SQL function `ensure_stage`: the format decides the kind of stage. */
const kinds: Record<string, StageKind> = {
  "1v1": "bracket",
  "2v2": "bracket",
  "3v3": "bracket",
  crew: "bracket",
  timed_battle: "bracket",
  solo_stage: "final",
  group_choreo: "final",
  audition: "prelim",
};

/** Null for a format with nothing to set up (workshops, audience tickets, 7-to-smoke). */
export const stageKindFor = (format: string): StageKind | null => kinds[format] ?? null;

export const BRACKET_SIZES = [4, 8, 16, 32] as const;

/** The bracket sizes the approved entries can fill: 4, 8, 16 or 32 and no more than are approved. */
export const bracketSizesFor = (approved: number): number[] =>
  BRACKET_SIZES.filter((n) => n <= approved);

/** The biggest bracket the approved entries can fill, or null with fewer than four. */
export const defaultBracketSize = (approved: number): number | null =>
  bracketSizesFor(approved).at(-1) ?? null;

/** Moves one item a place up (-1) or down (1). Returns the same order when it cannot move. */
export function moveEntry<T>(list: readonly T[], from: number, by: -1 | 1): T[] {
  const to = from + by;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

export type ShowCategory = {
  id: string;
  name: string;
  /** The dance style, "" when none was set. */
  style: string;
  format: string;
  kind: StageKind;
  stage: { id: string; status: string } | null;
  /** Approved entries in the order they registered: the default seed order. */
  approved: { id: string; name: string }[];
  /** The first round of a seeded bracket, in slot order. */
  firstRound: {
    slot: number;
    a: { id: string; name: string } | null;
    b: { id: string; name: string } | null;
  }[];
  /** A battle has begun, so the bracket can no longer change. */
  started: boolean;
};

export type ShowInput = {
  categories: { id: string; name: string; style?: string | null; format: string }[];
  stages: { id: string; category_id: string; kind: string; status: string; size: number | null }[];
  entries: { id: string; category_id: string; entry_no: number }[];
  names: ReadonlyMap<string, string>;
  battles: {
    stage_id: string;
    slot: number;
    entry_a: string | null;
    entry_b: string | null;
    status: string;
  }[];
};

export function toShowCategories(input: ShowInput): ShowCategory[] {
  const who = (id: string | null) => (id ? { id, name: input.names.get(id) ?? "Unknown" } : null);
  return input.categories.flatMap((c) => {
    const kind = stageKindFor(c.format);
    if (!kind) return [];
    const stage = input.stages.find((s) => s.category_id === c.id && s.kind === kind) ?? null;
    const battles = stage ? input.battles.filter((b) => b.stage_id === stage.id) : [];
    const first = stage?.size ? battles.filter((b) => b.slot < stage.size! / 2) : [];
    return [
      {
        id: c.id,
        name: c.name,
        style: c.style ?? "",
        format: c.format,
        kind,
        stage: stage ? { id: stage.id, status: stage.status } : null,
        approved: input.entries
          .filter((e) => e.category_id === c.id)
          .sort((a, b) => a.entry_no - b.entry_no)
          .map((e) => ({ id: e.id, name: input.names.get(e.id) ?? "Unknown" })),
        firstRound: first
          .sort((a, b) => a.slot - b.slot)
          .map((b) => ({ slot: b.slot, a: who(b.entry_a), b: who(b.entry_b) })),
        started: battles.some((b) => b.status !== "pending"),
      },
    ];
  });
}

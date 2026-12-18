// The "Champions" block of a finished event (PUB-1, STG-4): who won each category, from what the
// database already shows the public. Free of Supabase so it can be tested with plain objects.
import type { Board, Flow, Standing } from "@/lib/mock/show";

export type CategoryChampions = {
  categoryId: string;
  name: string;
  /** "points" for a scored category; empty for a bracket. */
  unit?: string;
  /** Best first. A shared place repeats. */
  rows: Standing[];
};

/** A scored category's published results: the first three rows (the organizer chose what shows). */
export function championsFromBoard(
  categoryId: string,
  name: string,
  board: Board | null,
): CategoryChampions | null {
  if (!board || board.rows.length === 0) return null;
  return { categoryId, name, unit: board.unit, rows: board.rows.slice(0, 3) };
}

/** A bracket's champion, and the other finalist as second place. Null until the final is decided. */
export function championsFromFlow(
  categoryId: string,
  name: string,
  flow: Flow | null,
): CategoryChampions | null {
  const champion = flow?.champion.name;
  if (!flow || !champion) return null;
  const final = flow.rounds?.at(-1)?.matches[0];
  const runnerUp = final && [final.a.name, final.b.name].find((n) => n && n !== champion);
  const rows: Standing[] = [{ name: champion, city: "", place: 1 }];
  if (runnerUp) rows.push({ name: runnerUp, city: "", place: 2 });
  return { categoryId, name, rows };
}

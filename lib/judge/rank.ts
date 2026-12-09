// Running rank in an audition (AUD-2): the judge drops each artist into their own ordered list.

/** Puts `id` at `index` (0 is first place). If it was already in the list it moves. */
export function placeAt(list: readonly string[], id: string, index: number): string[] {
  const without = list.filter((item) => item !== id);
  const at = Math.min(Math.max(index, 0), without.length);
  return [...without.slice(0, at), id, ...without.slice(at)];
}

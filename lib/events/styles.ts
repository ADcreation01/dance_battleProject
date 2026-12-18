// EVT-1, EVT-2: dance styles of an event. An organizer picks one of these or types their own, then
// adds categories under it. A style is only a label: the format of each category decides how it runs.
import { formatLabels, type Format } from "@/lib/mock/data";

/** Offered as one-tap choices. Anything else can be typed. */
export const stylePresets = [
  "Breaking",
  "Hip-hop",
  "Popping",
  "Locking",
  "Waacking",
  "House",
  "Krump",
  "Freestyle",
  "Bollywood",
  "Contemporary",
] as const;

export const STYLE_MIN = 2;
export const STYLE_MAX = 40;

/** The style as it is stored: spaces trimmed and runs of spaces made single. */
export const cleanStyle = (value: string) => value.trim().replace(/\s+/g, " ");

/** What is wrong with a typed style, or null when it is fine. */
export function styleIssue(value: string): string | null {
  const style = cleanStyle(value);
  if (style.length < STYLE_MIN) return "Name the dance style, at least 2 letters.";
  if (style.length > STYLE_MAX) return `Keep the style under ${STYLE_MAX} letters.`;
  return null;
}

/** "Breaking 1v1": the name a new category starts with. With no style it is just the format. */
export const defaultCategoryName = (style: string, format: Format) =>
  style ? `${cleanStyle(style)} ${formatLabels[format]}` : formatLabels[format];

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** True when this style is already in the list, ignoring capital letters. */
export const hasStyle = (styles: readonly string[], style: string) =>
  styles.some((s) => same(s, cleanStyle(style)));

/** A category group: its style ("" when none was set) and the categories under it, in order. */
export type StyleGroup<T> = { style: string; categories: T[] };

/**
 * Categories grouped by style, in the order each style first appears. Styles that differ only in
 * capital letters are one group. `extra` are styles added in the wizard that have no category yet.
 * Categories with no style come last, in a group whose style is "".
 */
export function groupByStyle<T extends { style?: string | null }>(
  categories: readonly T[],
  extra: readonly string[] = [],
): StyleGroup<T>[] {
  const groups: StyleGroup<T>[] = [];
  const noStyle: T[] = [];
  const find = (style: string) => groups.find((g) => same(g.style, style));
  for (const c of categories) {
    const style = cleanStyle(c.style ?? "");
    if (!style) {
      noStyle.push(c);
      continue;
    }
    const group = find(style);
    if (group) group.categories.push(c);
    else groups.push({ style, categories: [c] });
  }
  for (const raw of extra) {
    const style = cleanStyle(raw);
    if (style && !find(style)) groups.push({ style, categories: [] });
  }
  if (noStyle.length) groups.push({ style: "", categories: noStyle });
  return groups;
}

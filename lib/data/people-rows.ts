// Public profiles and crews (PRO-1, PRO-2): results and stats worked out from public rows, and
// social links made safe to show. Free of Supabase so it can be tested with plain objects.
import type { ResultLine } from "@/lib/mock/people";

export type BattleRow = {
  id: string;
  stage_id: string;
  slot: number;
  entry_a: string | null;
  entry_b: string | null;
  winner: string | null;
  status: string;
};
export type StageRow = { id: string; category_id: string; kind: string; size: number | null };
export type CategoryRow = { id: string; name: string; event_id: string };
export type EventRow = {
  id: string;
  title: string;
  slug: string;
  starts_at: string;
  status: string;
};

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

/**
 * How far each entry got in a knockout bracket: "1st" for the champion, "2nd" for the loser of the
 * final, otherwise "Top N" for the round they went out in. Entries still in the bracket have no place.
 */
export function bracketPlaces(size: number, battles: readonly BattleRow[]): Map<string, string> {
  const places = new Map<string, string>();
  const bySlot = new Map(battles.map((b) => [b.slot, b]));
  let start = 0;
  for (let count = size / 2; count >= 1; count /= 2) {
    for (let slot = start; slot < start + count; slot++) {
      const b = bySlot.get(slot);
      if (!b || b.status !== "decided" || !b.winner) continue;
      const loser = b.entry_a === b.winner ? b.entry_b : b.entry_a;
      if (loser) places.set(loser, count === 1 ? "2nd" : `Top ${count * 2}`);
      if (count === 1) places.set(b.winner, "1st");
    }
    start += count;
  }
  return places;
}

const month = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export type ResultInput = {
  entryIds: ReadonlySet<string>;
  battles: readonly BattleRow[];
  stages: readonly StageRow[];
  categories: readonly CategoryRow[];
  events: readonly EventRow[];
  /** Published placements of scored categories: entry id to place. */
  scored: ReadonlyMap<string, number>;
  /** Category of each entry, so a scored place can be put under its event. */
  entryCategory: ReadonlyMap<string, string>;
};

/** Results for finished events only, newest first (PRO-1: they fill in after each published event). */
export function toResultLines(input: ResultInput): ResultLine[] {
  const eventOf = new Map(input.events.map((e) => [e.id, e]));
  const categoryOf = new Map(input.categories.map((c) => [c.id, c]));
  const lines: { line: ResultLine; at: number; rank: number }[] = [];
  const rankOf = (place: string) =>
    place === "1st" ? 1 : place === "2nd" ? 2 : place === "3rd" ? 3 : 4;

  const add = (categoryId: string, place: string) => {
    const category = categoryOf.get(categoryId);
    const event = category && eventOf.get(category.event_id);
    if (!category || !event || event.status !== "done") return;
    lines.push({
      line: {
        place,
        event: event.title,
        slug: event.slug,
        note: `${category.name} · ${month.format(new Date(event.starts_at))}`,
      },
      at: Date.parse(event.starts_at),
      rank: rankOf(place),
    });
  };

  for (const stage of input.stages.filter((s) => s.kind === "bracket")) {
    const own = input.battles.filter((b) => b.stage_id === stage.id);
    const places = bracketPlaces(stage.size ?? own.length + 1, own);
    for (const [entryId, place] of places) {
      if (input.entryIds.has(entryId)) add(stage.category_id, place);
    }
  }
  for (const [entryId, place] of input.scored) {
    const categoryId = input.entryCategory.get(entryId);
    if (input.entryIds.has(entryId) && categoryId) add(categoryId, ordinal(place));
  }
  return lines.sort((a, b) => b.at - a.at || a.rank - b.rank).map((l) => l.line);
}

const topFour = new Set(["1st", "2nd", "3rd", "Top 4"]);

export function resultStats(results: readonly ResultLine[]) {
  return [
    { value: String(results.filter((r) => r.place === "1st").length), label: "Titles" },
    { value: String(results.filter((r) => topFour.has(r.place)).length), label: "Top 4" },
    { value: String(new Set(results.map((r) => r.slug)).size), label: "Events" },
  ];
}

export type SocialLink = { label: string; href: string };

const handleOk = /^[A-Za-z0-9._-]{1,40}$/;

/** Instagram, YouTube and a website from the profile's socials. A handle or an https link; nothing else is shown. */
export function socialLinks(socials: unknown): SocialLink[] {
  if (!socials || typeof socials !== "object") return [];
  const raw = socials as Record<string, unknown>;
  const out: SocialLink[] = [];
  const secure = (value: string) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.toString() : null;
    } catch {
      return null;
    }
  };
  const pick = (key: string, label: string, base: string) => {
    const value = typeof raw[key] === "string" ? raw[key].trim() : "";
    if (!value) return;
    const link = value.startsWith("http")
      ? secure(value)
      : handleOk.test(value.replace(/^@/, ""))
        ? base + value.replace(/^@/, "")
        : null;
    if (link) out.push({ label, href: link });
  };
  pick("instagram", "Instagram", "https://www.instagram.com/");
  pick("youtube", "YouTube", "https://www.youtube.com/@");
  const site = typeof raw.website === "string" ? secure(raw.website.trim()) : null;
  if (site) out.push({ label: "Website", href: site });
  return out;
}

export type JudgedEventRow = {
  slug: string | null;
  title: string | null;
  starts_at: string | null;
  city: string | null;
  status: string | null;
  poster_url: string | null;
};

export type FeaturedEvent = {
  slug: string;
  name: string;
  startsAt: string;
  city: string;
  /** Still to come (published or live), so the page can mark it. */
  upcoming: boolean;
  posterUrl: string | null;
};

export const maxFeatured = 6;

/** The artist's top events: events they judge, newest first, at most six. Drafts never show. */
export function featuredEvents(
  rows: readonly JudgedEventRow[],
  imageOf: (url: string | null) => string | null,
): FeaturedEvent[] {
  return rows
    .flatMap((row) =>
      row.slug && row.title && row.starts_at && row.status && row.status !== "draft"
        ? [
            {
              slug: row.slug,
              name: row.title,
              startsAt: row.starts_at,
              city: row.city ?? "",
              upcoming: row.status === "published" || row.status === "live",
              posterUrl: imageOf(row.poster_url),
            },
          ]
        : [],
    )
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
    .slice(0, maxFeatured);
}

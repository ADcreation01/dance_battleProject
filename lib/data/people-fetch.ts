// Reads public profiles and crews (PRO-1, PRO-2) with the anonymous key. Everything here is already
// public through row-level security: profiles, crews, active members, entries by name, battles.
// Free of "use client" so the server can use it too.
import type { ResultLine } from "@/lib/mock/people";
import type { Db } from "@/lib/supabase/client";
import { supabaseUrl } from "@/lib/supabase/env";
import { ownImage, videosOf } from "./artist-rows";
import {
  featuredEvents,
  type FeaturedEvent,
  resultStats,
  socialLinks,
  toResultLines,
  type BattleRow,
  type CategoryRow,
  type EventRow,
  type SocialLink,
  type StageRow,
} from "./people-rows";
import type { PublicResultRow } from "./results-rows";

type Stat = { value: string; label: string };

/** Results of finished events for a set of entries: bracket places and published scored placements. */
async function fetchResultLines(
  db: Db,
  entries: readonly { id: string; category_id: string }[],
): Promise<ResultLine[]> {
  if (entries.length === 0) return [];
  const entryIds = new Set(entries.map((e) => e.id));
  const categoryIds = [...new Set(entries.map((e) => e.category_id))];

  const [stages, categories] = await Promise.all([
    db.from("stages").select("id, category_id, kind, size").in("category_id", categoryIds),
    db.from("categories").select("id, name, event_id, results_mode").in("id", categoryIds),
  ]);
  if (stages.error) throw stages.error;
  if (categories.error) throw categories.error;
  const stageRows = (stages.data ?? []) as StageRow[];
  const stageIds = stageRows.filter((s) => s.kind === "bracket").map((s) => s.id);
  const eventIds = [...new Set((categories.data ?? []).map((c) => c.event_id))];

  const [battles, events] = await Promise.all([
    stageIds.length
      ? db
          .from("battles")
          .select("id, stage_id, slot, entry_a, entry_b, winner, status")
          .in("stage_id", stageIds)
      : Promise.resolve({ data: [], error: null }),
    db.from("events").select("id, title, slug, starts_at, status").in("id", eventIds),
  ]);
  if (battles.error) throw battles.error;
  if (events.error) throw events.error;

  // Scored categories only answer once the organizer has published them.
  const scored = new Map<string, number>();
  const entryCategory = new Map(entries.map((e) => [e.id, e.category_id]));
  const published = (categories.data ?? []).filter(
    (c) => c.results_mode && c.results_mode !== "none",
  );
  const rankings = await Promise.all(
    published.map((c) => db.rpc("category_results", { p_category: c.id })),
  );
  for (const result of rankings) {
    for (const row of (result.data ?? []) as PublicResultRow[]) {
      if (entryIds.has(row.entry_id)) scored.set(row.entry_id, Number(row.place));
    }
  }

  return toResultLines({
    entryIds,
    battles: (battles.data ?? []) as BattleRow[],
    stages: stageRows,
    categories: (categories.data ?? []) as CategoryRow[],
    events: (events.data ?? []) as EventRow[],
    scored,
    entryCategory,
  });
}

export type ProfilePage = {
  id: string;
  name: string;
  handle: string;
  city: string;
  bio: string;
  styles: string[];
  /** Null for a dancer; set for an artist, with the verified gold ring. */
  artist: { verified: boolean } | null;
  crew: { slug: string; name: string } | null;
  stats: Stat[];
  results: ResultLine[];
  links: SocialLink[];
  /** Links to the artist's videos on YouTube, Instagram or Vimeo. */
  videos: string[];
  avatarUrl: string | null;
  bannerUrl: string | null;
  judging: { slug: string; name: string; startsAt: string; city: string }[];
  /** PRO-3: the artist said they have been a judge. Judge details show only then. */
  judge: boolean;
  /** How many events they joined as a judge (counted whether or not they declared). */
  judgedCount: number;
  /** Top events: events the artist judges, newest first, with their posters when they have one. */
  featured: FeaturedEvent[];
};

export async function fetchProfile(db: Db, handle: string): Promise<ProfilePage | null> {
  const profile = await db
    .from("profiles")
    .select("id, name, handle, city, bio, styles, socials, avatar_url, banner_url, judge_declared")
    .eq("handle", handle)
    .maybeSingle();
  if (profile.error) throw profile.error;
  const p = profile.data;
  if (!p || !p.handle) return null;

  const [artist, membership, entries, judges] = await Promise.all([
    db.from("public_artists").select("verified").eq("user_id", p.id).maybeSingle(),
    db
      .from("crew_members")
      .select("crews(slug, name)")
      .eq("user_id", p.id)
      .eq("status", "active")
      .limit(1),
    db.from("public_entries").select("id, category_id").eq("handle", p.handle),
    db.from("public_event_judges").select("event_id").eq("user_id", p.id),
  ]);
  for (const r of [artist, membership, entries, judges]) if (r.error) throw r.error;

  const results = await fetchResultLines(
    db,
    (entries.data ?? []).flatMap((e) =>
      e.id && e.category_id ? [{ id: e.id, category_id: e.category_id }] : [],
    ),
  );

  const judgedIds = [
    ...new Set((judges.data ?? []).flatMap((j) => (j.event_id ? [j.event_id] : []))),
  ];
  const judged = judgedIds.length
    ? await db
        .from("events")
        .select("slug, title, starts_at, city, status, poster_url")
        .in("id", judgedIds)
        .order("starts_at")
    : { data: [], error: null };
  if (judged.error) throw judged.error;
  const upcoming = {
    data: (judged.data ?? []).filter((e) => e.status === "published" || e.status === "live"),
  };

  const crew = (membership.data ?? [])
    .map((m) => m.crews)
    .flat()
    .find((c): c is { slug: string; name: string } => !!c && typeof c === "object" && "slug" in c);

  return {
    id: p.id,
    name: p.name,
    handle: p.handle,
    city: p.city ?? "",
    bio: p.bio ?? "",
    styles: p.styles,
    artist: artist.data ? { verified: artist.data.verified ?? false } : null,
    crew: crew ?? null,
    stats: resultStats(results),
    results,
    links: socialLinks(p.socials),
    videos: videosOf(p.socials),
    avatarUrl: ownImage(p.avatar_url, supabaseUrl),
    bannerUrl: ownImage(p.banner_url, supabaseUrl),
    // Without the declaration nothing about judging leaves the server.
    judge: p.judge_declared,
    judgedCount: p.judge_declared ? judgedIds.length : 0,
    featured: p.judge_declared
      ? featuredEvents(judged.data ?? [], (url) => ownImage(url, supabaseUrl))
      : [],
    judging: p.judge_declared
      ? (upcoming.data ?? []).flatMap((e) =>
          e.slug && e.title && e.starts_at
            ? [{ slug: e.slug, name: e.title, startsAt: e.starts_at, city: e.city ?? "" }]
            : [],
        )
      : [],
  };
}

export type CrewPage = {
  id: string;
  slug: string;
  name: string;
  city: string;
  styles: string[];
  stats: Stat[];
  members: { name: string; role: "Captain" | "Member"; handle?: string }[];
  results: ResultLine[];
};

export async function fetchCrewPage(db: Db, slug: string): Promise<CrewPage | null> {
  const crew = await db
    .from("crews")
    .select("id, slug, name, city, styles, captain_id")
    .eq("slug", slug)
    .maybeSingle();
  if (crew.error) throw crew.error;
  const c = crew.data;
  if (!c) return null;

  const [members, entries] = await Promise.all([
    db.from("crew_members").select("user_id").eq("crew_id", c.id).eq("status", "active"),
    db.from("public_entries").select("id, category_id").eq("crew_slug", c.slug),
  ]);
  if (members.error) throw members.error;
  if (entries.error) throw entries.error;
  const ids = (members.data ?? []).map((m) => m.user_id);
  const people = ids.length
    ? await db.from("profiles").select("id, name, handle").in("id", ids)
    : { data: [], error: null };
  if (people.error) throw people.error;
  const byId = new Map((people.data ?? []).map((p) => [p.id, p]));

  const results = await fetchResultLines(
    db,
    (entries.data ?? []).flatMap((e) =>
      e.id && e.category_id ? [{ id: e.id, category_id: e.category_id }] : [],
    ),
  );
  const list = ids.map((id) => ({
    name: byId.get(id)?.name ?? "Dancer",
    role: id === c.captain_id ? ("Captain" as const) : ("Member" as const),
    handle: byId.get(id)?.handle ?? undefined,
  }));
  list.sort(
    (a, b) =>
      Number(b.role === "Captain") - Number(a.role === "Captain") || a.name.localeCompare(b.name),
  );
  const [titles, , events] = resultStats(results);
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    city: c.city ?? "",
    styles: c.styles,
    stats: [titles!, { value: String(list.length), label: "Members" }, events!],
    members: list,
    results,
  };
}

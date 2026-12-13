// The artist profile as stored: how the form's values map to the profile row and back. Free of
// Supabase so it can be tested with plain objects.
import {
  isVideoLink,
  maxVideos,
  type ArtistInput,
  type ArtistValues,
} from "@/lib/validation/artist";

type ProfileRow = {
  name: string;
  handle: string | null;
  city: string | null;
  bio: string | null;
  styles: string[];
  socials: unknown;
  judge_declared: boolean;
};

const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The video links of a profile. Anything that is not a link to a video site is left out. */
export function videosOf(socials: unknown): string[] {
  const raw = asObject(socials).videos;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === "string" && isVideoLink(v))
    .map((v) => v.trim())
    .slice(0, maxVideos);
}

/** What the form starts with. */
export function formFromProfile(row: ProfileRow): ArtistInput {
  const socials = asObject(row.socials);
  return {
    name: row.name,
    handle: row.handle ?? "",
    city: row.city ?? "",
    bio: row.bio ?? "",
    styles: row.styles,
    judge: row.judge_declared,
    videos: videosOf(row.socials),
    instagram: text(socials.instagram),
    youtube: text(socials.youtube),
    website: text(socials.website),
  };
}

/** The socials column after a save. Keys this form does not know stay as they were. */
export function socialsFrom(existing: unknown, values: ArtistValues): Record<string, unknown> {
  const next = { ...asObject(existing) };
  const set = (key: string, value: string) => {
    if (value) next[key] = value;
    else delete next[key];
  };
  set("instagram", values.instagram);
  set("youtube", values.youtube);
  set("website", values.website);
  if (values.videos.length) next.videos = values.videos;
  else delete next.videos;
  return next;
}

/**
 * A picture address that can be shown. Only files in this project's public storage are used, so a
 * profile cannot point a visitor's browser at someone else's server.
 */
export function ownImage(url: string | null | undefined, supabaseUrl: string): string | null {
  if (!url || !supabaseUrl) return null;
  return url.startsWith(`${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/`) ? url : null;
}

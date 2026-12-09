// The artist profile form (PRO-3). The same schema checks the form and the save, so what the
// screen accepts is what the database stores. zod/mini keeps the page small.
import * as z from "zod/mini";

export const maxStyles = 10;
export const maxVideos = 6;

const videoPattern = /^https:\/\/(www\.)?(youtube\.com|youtu\.be|instagram\.com|vimeo\.com)\/\S+$/i;
const accountPattern = /^@?[A-Za-z0-9._-]{1,40}$/;

export const isVideoLink = (value: string) => videoPattern.test(value.trim());

/** A handle like @raze or a link that starts with https://. */
function isAccount(value: string) {
  if (accountPattern.test(value)) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const account = (what: string) =>
  z.string().check(
    z.trim(),
    z.maxLength(200, "Use a shorter link."),
    z.refine((value) => value === "" || isAccount(value), `Add your ${what} @handle or a link.`),
  );

export const artistSchema = z.object({
  name: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "Enter the name to show."),
      z.maxLength(80, "Use 80 characters or fewer."),
    ),
  handle: z.string().check(
    z.overwrite((value) => value.trim().toLowerCase().replace(/^@/, "")),
    z.regex(/^[a-z0-9_-]{3,30}$/, "Use 3 to 30 letters, numbers, - or _."),
  ),
  city: z.string().check(z.trim(), z.maxLength(60, "Use a shorter city name.")),
  bio: z.string().check(z.trim(), z.maxLength(400, "Use 400 characters or fewer.")),
  styles: z
    .array(z.string().check(z.trim(), z.minLength(1), z.maxLength(30)))
    .check(z.maxLength(maxStyles, `Keep it to ${maxStyles} styles.`)),
  videos: z
    .array(
      z
        .string()
        .check(z.trim(), z.refine(isVideoLink, "Paste a YouTube, Instagram or Vimeo link.")),
    )
    .check(z.maxLength(maxVideos, `Keep it to ${maxVideos} videos.`)),
  instagram: account("Instagram"),
  youtube: account("YouTube"),
  website: z.string().check(
    z.trim(),
    z.maxLength(200, "Use a shorter link."),
    z.refine(
      (value) => value === "" || /^https:\/\/\S+\.\S+$/.test(value),
      "Add a link that starts with https://.",
    ),
  ),
});

export type ArtistInput = z.input<typeof artistSchema>;
export type ArtistValues = z.output<typeof artistSchema>;

/** Checks the form. On failure, one message per field to show under it. */
export function parseArtist(
  input: ArtistInput,
):
  | { ok: true; data: ArtistValues }
  | { ok: false; errors: Partial<Record<keyof ArtistInput, string>> } {
  const result = z.safeParse(artistSchema, input);
  if (result.success) return { ok: true, data: result.data };
  const errors: Partial<Record<keyof ArtistInput, string>> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof ArtistInput | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

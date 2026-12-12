// REG-1: what an artist profile needs before the person can register in a category. The database
// checks the same thing in private.artist_profile_ready (migration 20261212193750); keep the two in
// step. The super admin's verification (the gold ring) is not needed.

export type ReadyProfile = {
  /** True once the person turned the artist profile on. */
  on: boolean;
  name: string | null;
  handle: string | null;
  city: string | null;
  bio: string | null;
  styles: string[] | null;
};

const blank = (value: string | null) => !value || value.trim() === "";

/** The things still to do, in the words shown on screen. Empty means the person can register. */
export function missingForRegistering(profile: ReadyProfile): string[] {
  const missing: string[] = [];
  if (!profile.on) missing.push("turn on your artist profile");
  if (blank(profile.name)) missing.push("your name");
  if (blank(profile.handle)) missing.push("a handle");
  if (blank(profile.city)) missing.push("your city");
  if (!profile.styles || profile.styles.length === 0) missing.push("at least one style");
  if (blank(profile.bio)) missing.push("a bio");
  return missing;
}

/** "Still to do: a handle, your city and a bio." */
export function missingSentence(missing: string[]): string {
  if (missing.length === 0) return "";
  const list =
    missing.length === 1
      ? missing[0]!
      : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;
  return `Still to do: ${list}.`;
}

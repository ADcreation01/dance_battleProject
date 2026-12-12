// EVT-1, EVT-4: the judges an organizer lists on the event page, with their details. Pure helpers,
// so the typing rules and the links are tested without a browser or a database.

export const SOCIAL_KINDS = ["instagram", "youtube", "facebook", "x", "website"] as const;
export type SocialKind = (typeof SOCIAL_KINDS)[number];

export const socialLabels: Record<SocialKind, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  facebook: "Facebook",
  x: "X",
  website: "Website",
};

export type JudgeDraft = {
  id: string;
  name: string;
  /** For example "Head judge" or "Guest judge". */
  role: string;
  achievement: string;
  about: string;
  /** A small picture as a data URL while editing, or the saved https address. Empty means none. */
  photo: string;
  socials: Record<SocialKind, string>;
};

export const JUDGE_LIMITS = {
  name: 60,
  role: 40,
  achievement: 120,
  about: 400,
  /** A line-up, not a crowd; the database holds the same limit. */
  count: 12,
} as const;

export const emptySocials = (): Record<SocialKind, string> => ({
  instagram: "",
  youtube: "",
  facebook: "",
  x: "",
  website: "",
});

export const newJudge = (id: string): JudgeDraft => ({
  id,
  name: "",
  role: "Judge",
  achievement: "",
  about: "",
  photo: "",
  socials: emptySocials(),
});

const HOSTS: Record<Exclude<SocialKind, "website">, RegExp> = {
  instagram: /^(?:www\.)?instagram\.com$/i,
  youtube: /^(?:www\.|m\.)?youtube\.com$/i,
  facebook: /^(?:www\.|m\.)?facebook\.com$/i,
  x: /^(?:www\.)?(?:x|twitter)\.com$/i,
};
const HANDLE = /^[A-Za-z0-9._-]{1,50}$/;

/**
 * What to save for one social field. A handle ("@mira.k" or "mira.k") is kept without the "@".
 * A pasted profile link is cut down to the handle. A website stays a full https link.
 * Returns null when what was typed is not usable.
 */
export function cleanSocial(kind: SocialKind, input: string): string | null {
  const text = input.trim();
  if (!text) return "";
  if (kind === "website") {
    const link = /^https?:\/\//i.test(text) ? text : `https://${text}`;
    try {
      const url = new URL(link);
      return url.hostname.includes(".") && !/\s/.test(text)
        ? url.toString().replace(/\/$/, "")
        : null;
    } catch {
      return null;
    }
  }
  let handle = text;
  if (/[/.]/.test(text) && /^(?:https?:\/\/)?[^/\s]+\.[^/\s]+\//i.test(text)) {
    try {
      const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
      if (!HOSTS[kind].test(url.hostname)) return null;
      const parts = url.pathname.split("/").filter(Boolean);
      // youtube.com/channel/<id> and /c/<name> carry the handle in the second part.
      handle =
        (kind === "youtube" && /^(channel|c|user)$/i.test(parts[0] ?? "") ? parts[1] : parts[0]) ??
        "";
    } catch {
      return null;
    }
  }
  handle = handle.replace(/^@/, "");
  return HANDLE.test(handle) ? handle : null;
}

/** The link for a saved social value, or null when there is none. */
export function socialUrl(kind: SocialKind, value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  switch (kind) {
    case "instagram":
      return `https://www.instagram.com/${v}`;
    case "youtube":
      return `https://www.youtube.com/@${v}`;
    case "facebook":
      return `https://www.facebook.com/${v}`;
    case "x":
      return `https://x.com/${v}`;
    default:
      return v;
  }
}

/** The text shown on a link: "@mira.k" for a handle, the host for a website. */
export function socialText(kind: SocialKind, value: string): string {
  if (kind !== "website") return `@${value}`;
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

/** The social links of one judge that are filled in, in a fixed order. */
export const socialLinks = (socials: Partial<Record<SocialKind, string>>) =>
  SOCIAL_KINDS.flatMap((kind) => {
    const value = socials[kind]?.trim();
    const url = value ? socialUrl(kind, value) : null;
    return value && url
      ? [{ kind, label: socialLabels[kind], text: socialText(kind, value), url }]
      : [];
  });

/** Field errors for one judge, keyed by field name. Empty means fine. */
export function judgeErrors(j: JudgeDraft): Partial<Record<keyof JudgeDraft | SocialKind, string>> {
  const errors: Partial<Record<keyof JudgeDraft | SocialKind, string>> = {};
  if (j.name.trim().length < 2) errors.name = "Enter the judge's name.";
  else if (j.name.length > JUDGE_LIMITS.name)
    errors.name = `Keep the name under ${JUDGE_LIMITS.name} characters.`;
  if (!j.role.trim()) errors.role = "Enter a role, like Head judge.";
  else if (j.role.length > JUDGE_LIMITS.role)
    errors.role = `Keep the role under ${JUDGE_LIMITS.role} characters.`;
  if (j.achievement.length > JUDGE_LIMITS.achievement) {
    errors.achievement = `Keep it under ${JUDGE_LIMITS.achievement} characters.`;
  }
  if (j.about.length > JUDGE_LIMITS.about)
    errors.about = `Keep it under ${JUDGE_LIMITS.about} characters.`;
  for (const kind of SOCIAL_KINDS) {
    if (cleanSocial(kind, j.socials[kind]) === null) {
      errors[kind] =
        kind === "website"
          ? "Enter a website link, like example.com."
          : "Enter the handle, like @name.";
    }
  }
  return errors;
}

/** What is wrong with the line-up as a whole, in words for the publish checklist. */
export function judgeIssues(judges: readonly JudgeDraft[]): string[] {
  const issues: string[] = [];
  if (judges.length > JUDGE_LIMITS.count) issues.push(`List at most ${JUDGE_LIMITS.count} judges.`);
  for (const j of judges) {
    if (Object.keys(judgeErrors(j)).length)
      issues.push(`Check the details of ${j.name.trim() || "a judge"}.`);
  }
  return issues;
}

export type JudgeShortfall = {
  /** The most judges any judged category asks for. */
  needed: number;
  /** Judges added so far. */
  added: number;
  /** How many more to add; 0 when there are enough. */
  missing: number;
  /** The categories that ask for that many. */
  categories: string[];
};

/**
 * EVT-4: a category asks for a number of judges, so the organizer is told when fewer have been
 * added. A judge can be listed on the event page (a profile), invited by email, or both, and the
 * two lists do not say who is the same person. The larger of the two is used, so nobody is
 * counted twice. It is a warning only: judges can also join later with the event code.
 */
export function judgeShortfall(draft: {
  categories: readonly { name: string; judges: number; method: string }[];
  judges: readonly unknown[];
  judgeEmails: readonly unknown[];
}): JudgeShortfall {
  const judged = draft.categories.filter((c) => c.method !== "none" && c.judges > 0);
  const needed = Math.max(0, ...judged.map((c) => c.judges));
  const added = Math.max(draft.judges.length, draft.judgeEmails.length);
  return {
    needed,
    added,
    missing: Math.max(0, needed - added),
    categories: judged.filter((c) => c.judges === needed).map((c) => c.name),
  };
}

/** The warning in plain words, or null when there is nothing to warn about. */
export function judgeShortfallText(s: JudgeShortfall): string | null {
  if (s.missing === 0) return null;
  const who = s.categories.length ? ` (${s.categories.join(", ")})` : "";
  const have = s.added === 0 ? "You have not added any yet" : `You have added ${s.added}`;
  return `Your categories need ${s.needed} judge${s.needed === 1 ? "" : "s"}${who}. ${have}. Add ${s.missing} more.`;
}

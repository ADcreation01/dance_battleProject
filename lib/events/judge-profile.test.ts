import { describe, expect, it } from "vitest";
import {
  cleanSocial,
  judgeErrors,
  judgeIssues,
  judgeShortfall,
  judgeShortfallText,
  newJudge,
  socialLinks,
  socialUrl,
  type JudgeDraft,
} from "./judge-profile";

const judge = (change: Partial<JudgeDraft> = {}): JudgeDraft => ({
  ...newJudge("j1"),
  name: "Mira Kapoor",
  ...change,
});

describe("EVT-1 judge social handles", () => {
  it("keeps a handle without the @", () => {
    expect(cleanSocial("instagram", "@mira.k")).toBe("mira.k");
    expect(cleanSocial("x", "mira_k")).toBe("mira_k");
    expect(cleanSocial("instagram", "  ")).toBe("");
  });

  it("cuts a pasted profile link down to the handle", () => {
    expect(cleanSocial("instagram", "https://www.instagram.com/mira.k/?hl=en")).toBe("mira.k");
    expect(cleanSocial("instagram", "instagram.com/mira.k")).toBe("mira.k");
    expect(cleanSocial("youtube", "https://youtube.com/@mirak")).toBe("mirak");
    expect(cleanSocial("youtube", "https://youtube.com/channel/mirak")).toBe("mirak");
    expect(cleanSocial("x", "https://twitter.com/mira_k")).toBe("mira_k");
  });

  it("refuses a link to another network and handles with spaces", () => {
    expect(cleanSocial("instagram", "https://facebook.com/mira")).toBeNull();
    expect(cleanSocial("instagram", "mira k")).toBeNull();
    expect(cleanSocial("facebook", "mira!")).toBeNull();
  });

  it("keeps a website as a full link", () => {
    expect(cleanSocial("website", "mirakapoor.com")).toBe("https://mirakapoor.com");
    expect(cleanSocial("website", "https://mirakapoor.com/")).toBe("https://mirakapoor.com");
    expect(cleanSocial("website", "not a site")).toBeNull();
    expect(cleanSocial("website", "localhost")).toBeNull();
  });

  it("builds the profile link for each network", () => {
    expect(socialUrl("instagram", "mira.k")).toBe("https://www.instagram.com/mira.k");
    expect(socialUrl("youtube", "mirak")).toBe("https://www.youtube.com/@mirak");
    expect(socialUrl("facebook", "mira")).toBe("https://www.facebook.com/mira");
    expect(socialUrl("x", "mira_k")).toBe("https://x.com/mira_k");
    expect(socialUrl("website", "https://mirakapoor.com")).toBe("https://mirakapoor.com");
    expect(socialUrl("instagram", "")).toBeNull();
  });

  it("lists only the filled-in links, with readable text", () => {
    const links = socialLinks({ instagram: "mira.k", website: "https://www.mirakapoor.com" });
    expect(links.map((l) => [l.label, l.text])).toEqual([
      ["Instagram", "@mira.k"],
      ["Website", "mirakapoor.com"],
    ]);
    expect(socialLinks({})).toEqual([]);
  });
});

describe("EVT-1 judge details", () => {
  it("needs a name and a role, nothing else", () => {
    expect(judgeErrors(judge())).toEqual({});
    expect(judgeErrors(judge({ name: "M" }))).toHaveProperty("name");
    expect(judgeErrors(judge({ role: " " }))).toHaveProperty("role");
  });

  it("limits the length of each text field", () => {
    expect(judgeErrors(judge({ achievement: "x".repeat(121) }))).toHaveProperty("achievement");
    expect(judgeErrors(judge({ about: "x".repeat(401) }))).toHaveProperty("about");
    expect(judgeErrors(judge({ about: "x".repeat(400), achievement: "x".repeat(120) }))).toEqual(
      {},
    );
  });

  it("flags a social field that cannot be used", () => {
    const j = judge();
    expect(judgeErrors({ ...j, socials: { ...j.socials, instagram: "mira k" } })).toHaveProperty(
      "instagram",
    );
  });

  it("names the judge in the publish checklist", () => {
    expect(judgeIssues([judge(), judge({ id: "j2", name: "M" })])).toEqual([
      "Check the details of M.",
    ]);
    expect(judgeIssues([judge({ id: "j3", name: "" })])).toEqual(["Check the details of a judge."]);
    expect(judgeIssues(Array.from({ length: 13 }, (_, i) => judge({ id: `j${i}` })))).toEqual([
      "List at most 12 judges.",
    ]);
    expect(judgeIssues([])).toEqual([]);
  });
});

describe("EVT-4 judge count warning", () => {
  const cat = (name: string, judges: number, method = "vote") => ({ name, judges, method });
  const people = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("asks for the rest when 3 are needed and 1 is added", () => {
    const s = judgeShortfall({ categories: [cat("1v1", 3)], judges: people(1), judgeEmails: [] });
    expect(s).toEqual({ needed: 3, added: 1, missing: 2, categories: ["1v1"] });
    expect(judgeShortfallText(s)).toBe(
      "Your categories need 3 judges (1v1). You have added 1. Add 2 more.",
    );
  });

  it("says so when none are added, and says 'judge' for one", () => {
    expect(
      judgeShortfallText(
        judgeShortfall({ categories: [cat("Solo", 1)], judges: [], judgeEmails: [] }),
      ),
    ).toBe("Your categories need 1 judge (Solo). You have not added any yet. Add 1 more.");
  });

  it("uses the biggest panel and names the categories that need it", () => {
    const s = judgeShortfall({
      categories: [cat("1v1", 3), cat("Solo", 5), cat("Crew", 5)],
      judges: people(2),
      judgeEmails: [],
    });
    expect(s).toMatchObject({ needed: 5, missing: 3, categories: ["Solo", "Crew"] });
  });

  it("counts a judge once when they are both listed and invited", () => {
    const s = judgeShortfall({
      categories: [cat("1v1", 3)],
      judges: people(2),
      judgeEmails: people(2),
    });
    expect(s.added).toBe(2);
    expect(s.missing).toBe(1);
    // Listed and invited are different people: the larger list is used, never the sum.
    expect(
      judgeShortfall({ categories: [cat("1v1", 3)], judges: people(1), judgeEmails: people(3) })
        .missing,
    ).toBe(0);
  });

  it("does not warn when there are enough, or when nothing is judged", () => {
    expect(
      judgeShortfallText(
        judgeShortfall({ categories: [cat("1v1", 3)], judges: people(3), judgeEmails: [] }),
      ),
    ).toBeNull();
    expect(
      judgeShortfallText(
        judgeShortfall({ categories: [cat("1v1", 5)], judges: people(6), judgeEmails: [] }),
      ),
    ).toBeNull();
    expect(
      judgeShortfallText(
        judgeShortfall({
          categories: [cat("Workshop", 0, "none"), cat("X", 3, "none")],
          judges: [],
          judgeEmails: [],
        }),
      ),
    ).toBeNull();
    expect(
      judgeShortfallText(judgeShortfall({ categories: [], judges: [], judgeEmails: [] })),
    ).toBeNull();
  });
});

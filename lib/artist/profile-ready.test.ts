import { describe, expect, it } from "vitest";
import { missingForRegistering, missingSentence, type ReadyProfile } from "./profile-ready";

// The same cases as supabase/tests/artist_profile_required.test.sql.
const filled: ReadyProfile = {
  on: true,
  name: "Raze",
  handle: "raze",
  city: "Pune",
  bio: "I dance.",
  styles: ["breaking"],
};

describe("REG-1 artist profile ready to register", () => {
  it("a turned-on, filled profile is ready, with no verification needed", () => {
    expect(missingForRegistering(filled)).toEqual([]);
  });

  it("a profile that was never turned on is not ready", () => {
    expect(missingForRegistering({ ...filled, on: false })).toEqual([
      "turn on your artist profile",
    ]);
  });

  it("a blank bio (spaces only) is not filled", () => {
    expect(missingForRegistering({ ...filled, bio: "   " })).toEqual(["a bio"]);
  });

  it("no style, no handle and no city are each reported", () => {
    expect(missingForRegistering({ ...filled, styles: [], handle: null, city: "" })).toEqual([
      "a handle",
      "your city",
      "at least one style",
    ]);
  });

  it("a brand new account is missing everything", () => {
    expect(
      missingForRegistering({
        on: false,
        name: "",
        handle: null,
        city: null,
        bio: null,
        styles: null,
      }),
    ).toHaveLength(6);
  });
});

describe("REG-1 missing sentence", () => {
  it("is empty when nothing is missing", () => {
    expect(missingSentence([])).toBe("");
  });
  it("names one thing", () => {
    expect(missingSentence(["a bio"])).toBe("Still to do: a bio.");
  });
  it("joins several with commas and 'and'", () => {
    expect(missingSentence(["a handle", "your city", "a bio"])).toBe(
      "Still to do: a handle, your city and a bio.",
    );
  });
});

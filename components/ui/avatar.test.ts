import { describe, expect, it } from "vitest";
import { initials } from "./avatar";

describe("SHR-4: initials shown until photos are uploaded", () => {
  it.each([
    ["Anaya", "AN"],
    ["Kid Flux", "KF"],
    ["B-boy Raze", "RA"],
    ["Rhythm Republic", "RR"],
  ])("%s", (name, letters) => {
    expect(initials(name)).toBe(letters);
  });
});

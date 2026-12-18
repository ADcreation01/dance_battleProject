import { describe, expect, it } from "vitest";
import {
  cleanStyle,
  defaultCategoryName,
  groupByStyle,
  hasStyle,
  styleIssue,
  stylePresets,
} from "./styles";

describe("EVT-2 dance style names", () => {
  it("trims and tidies a typed style", () => {
    expect(cleanStyle("  Hip   hop ")).toBe("Hip hop");
  });

  it("needs 2 to 40 letters", () => {
    expect(styleIssue("")).toBe("Name the dance style, at least 2 letters.");
    expect(styleIssue(" a ")).toBe("Name the dance style, at least 2 letters.");
    expect(styleIssue("Waacking")).toBeNull();
    expect(styleIssue("x".repeat(41))).toBe("Keep the style under 40 letters.");
  });

  it("offers the common styles, with no repeats", () => {
    expect(new Set(stylePresets).size).toBe(stylePresets.length);
    expect(stylePresets).toContain("Breaking");
  });

  it("finds a style that was already added, ignoring capital letters", () => {
    expect(hasStyle(["Breaking"], " breaking ")).toBe(true);
    expect(hasStyle(["Breaking"], "Popping")).toBe(false);
  });

  it("starts a category's name from its style and format", () => {
    expect(defaultCategoryName("Breaking", "1v1")).toBe("Breaking 1v1");
    expect(defaultCategoryName("  Hip-hop ", "crew")).toBe("Hip-hop Crew battle");
    expect(defaultCategoryName("", "solo_stage")).toBe("Solo stage");
  });
});

describe("EVT-2 categories grouped under their style", () => {
  const c = (id: string, style: string) => ({ id, style });

  it("groups in the order each style first appears, merging capital-letter variants", () => {
    const groups = groupByStyle([c("a", "Popping"), c("b", "Breaking"), c("c", "popping")]);
    expect(groups.map((g) => [g.style, g.categories.map((x) => x.id)])).toEqual([
      ["Popping", ["a", "c"]],
      ["Breaking", ["b"]],
    ]);
  });

  it("puts categories with no style last", () => {
    const groups = groupByStyle([c("a", ""), c("b", "Breaking")]);
    expect(groups.map((g) => g.style)).toEqual(["Breaking", ""]);
  });

  it("keeps a style that has no category yet, once", () => {
    const groups = groupByStyle([c("a", "Breaking")], ["Locking", "breaking", "Locking"]);
    expect(groups.map((g) => [g.style, g.categories.length])).toEqual([
      ["Breaking", 1],
      ["Locking", 0],
    ]);
  });
});

import { describe, expect, it } from "vitest";
import { placeAt } from "./rank";

describe("AUD-2 running rank", () => {
  it("puts an artist at the chosen place", () => {
    expect(placeAt(["a", "b", "c"], "x", 1)).toEqual(["a", "x", "b", "c"]);
    expect(placeAt(["a", "b"], "x", 0)).toEqual(["x", "a", "b"]);
  });

  it("starts the list with the first artist", () => {
    expect(placeAt([], "x", 0)).toEqual(["x"]);
  });

  it("moves an artist who is already ranked", () => {
    expect(placeAt(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  });

  it("keeps a place past the end inside the list", () => {
    expect(placeAt(["a"], "x", 9)).toEqual(["a", "x"]);
    expect(placeAt(["a"], "x", -3)).toEqual(["x", "a"]);
  });
});

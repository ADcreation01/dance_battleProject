import { describe, expect, it } from "vitest";
import { fitWithin } from "./compress";

describe("PAY-1 screenshot compression", () => {
  it("scales the longest side down and keeps the ratio", () => {
    expect(fitWithin(2800, 1400, 1400)).toEqual({ width: 1400, height: 700 });
    expect(fitWithin(1000, 2000, 1000)).toEqual({ width: 500, height: 1000 });
  });

  it("never scales a small image up", () => {
    expect(fitWithin(600, 400, 1400)).toEqual({ width: 600, height: 400 });
  });
});

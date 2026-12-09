import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("PAY-3 CSV export", () => {
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell("Groove, Theory")).toBe('"Groove, Theory"');
    expect(csvCell('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
  });

  it("keeps numbers and empty cells plain", () => {
    expect(csvCell(300)).toBe("300");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });

  it("stops a typed name from running as a spreadsheet formula", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+91 98450")).toBe("'+91 98450");
    expect(csvCell("@sum")).toBe("'@sum");
    // A real negative number is a number, not text, so it is left alone.
    expect(csvCell(-5)).toBe("-5");
  });

  it("writes one line per row", () => {
    expect(
      toCsv([
        ["a", "b"],
        [1, 2],
      ]),
    ).toBe("a,b\r\n1,2\r\n");
  });
});

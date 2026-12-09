import * as z from "zod/mini";
import { describe, expect, it } from "vitest";
import { crewSchema } from "./crew";

describe("PRO-2 create a crew", () => {
  it("accepts a name and a city", () => {
    expect(z.safeParse(crewSchema, { name: " Rhythm Republic ", city: "Bengaluru" }).success).toBe(
      true,
    );
  });

  it("asks for both fields and limits the name", () => {
    const result = z.safeParse(crewSchema, { name: "x".repeat(31), city: "" });
    expect(result.success ? [] : result.error.issues.map((i) => i.path.join("."))).toEqual([
      "name",
      "city",
    ]);
  });
});

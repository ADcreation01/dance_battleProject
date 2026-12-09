import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function pagesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return pagesUnder(full);
    return name === "page.tsx" ? [full] : [];
  });
}

// catalogue-server is server-only, so its constant is read from the text.
const shared = Number(
  readFileSync(path.join(process.cwd(), "lib/data/catalogue-server.ts"), "utf8").match(
    /export const PUBLIC_REVALIDATE_SECONDS = (\d+);/,
  )?.[1],
);

describe("SHR-6 public pages refresh every 5 seconds", () => {
  it("writes the refresh time as a number in each public page, the same as the shared constant", () => {
    // Next reads `revalidate` without running code, so an imported name is refused at build time.
    const found = pagesUnder(path.join(process.cwd(), "app")).flatMap((file) => {
      const text = readFileSync(file, "utf8");
      expect(text, `${file} must not use an imported name`).not.toMatch(
        /export const revalidate = [A-Za-z_]/,
      );
      const match = text.match(/export const revalidate = (\d+);/);
      return match && text.includes("PUBLIC_REVALIDATE_SECONDS") ? [Number(match[1])] : [];
    });
    expect(found.length).toBeGreaterThanOrEqual(8);
    for (const seconds of found) expect(seconds).toBe(shared);
  });
});

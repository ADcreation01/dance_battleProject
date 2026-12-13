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

const root = process.cwd();
const appDir = path.join(root, "app");

// catalogue-server is server-only, so its constant is read from the text.
const shared = Number(
  readFileSync(path.join(root, "lib/data/catalogue-server.ts"), "utf8").match(
    /export const PUBLIC_REVALIDATE_SECONDS = (\d+);/,
  )?.[1],
);

// "app/(site)/events/page.tsx" is the address /events: route groups in brackets are not in the address.
const routeOf = (file: string) => {
  const parts = path
    .relative(appDir, path.dirname(file))
    .split(path.sep)
    .filter((part) => part && !/^\(.*\)$/.test(part));
  return `/${parts.join("/")}`;
};

// Always-fresh pages the Worker deliberately does not keep: a person who saves their artist profile
// is sent to their page and must see the change at once, not up to 5 seconds later.
const notKept = new Set(["/profile/[handle]"]);

describe("SHR-6 public pages refresh every 5 seconds", () => {
  it("writes the refresh time as a number in each live page, the same as the shared constant", () => {
    // Next reads `revalidate` without running code, so an imported name is refused at build time.
    const found = pagesUnder(appDir).flatMap((file) => {
      const text = readFileSync(file, "utf8");
      expect(text, `${file} must not use an imported name`).not.toMatch(
        /export const revalidate = [A-Za-z_]/,
      );
      const match = text.match(/export const revalidate = (\d+);/);
      return match && text.includes("PUBLIC_REVALIDATE_SECONDS") ? [Number(match[1])] : [];
    });
    expect(found.length).toBeGreaterThanOrEqual(6);
    for (const seconds of found) expect(seconds).toBe(shared);
  });

  // The pages that list events are drawn on every visit, so a new event shows at once. The Worker
  // (custom-worker.js) keeps each of them for the same 5 seconds, so a crowd costs one database read.
  it("keeps every always-fresh page in the Worker's 5 second page cache", () => {
    const worker = readFileSync(path.join(root, "custom-worker.js"), "utf8");
    const pattern = worker.match(/const PAGES = \/(.+)\/i;/)?.[1];
    expect(pattern, "custom-worker.js must define PAGES").toBeTruthy();
    const pages = new RegExp(pattern!, "i");
    expect(worker).toContain(`s-maxage=${shared}`);

    const dynamicPages = pagesUnder(appDir).filter((file) =>
      /export const dynamic = "force-dynamic";/.test(readFileSync(file, "utf8")),
    );
    expect(dynamicPages.length).toBeGreaterThanOrEqual(5);
    for (const file of dynamicPages.filter((f) => !notKept.has(routeOf(f)))) {
      expect(pages.test(routeOf(file)), `${routeOf(file)} is not in the Worker page cache`).toBe(
        true,
      );
    }
  });
});

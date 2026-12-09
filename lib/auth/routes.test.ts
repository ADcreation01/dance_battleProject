import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const app = fileURLToPath(new URL("../../app", import.meta.url));

/** Everything else must be behind a login and a role check. */
const publicAreas = ["page.tsx", "(site)/", "(auth)/", "(live)/", "screen/", "offline/"];
/** Screens that act on one event need that event's role, not just any login. */
const eventAreas = ["judge/[eventId]/", "gate/", "control/", "organizer/events/[eventId]/"];

const pages = readdirSync(app, { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file.endsWith("page.tsx"));

/** The page plus every layout above it, and the staff hub component it renders. */
function sources(page: string): string {
  const parts = page.split("/").slice(0, -1);
  const layouts = parts
    .map((_, i) => join(app, ...parts.slice(0, i + 1), "layout.tsx"))
    .filter(existsSync);
  return [join(app, page), ...layouts].map((file) => readFileSync(file, "utf8")).join("\n");
}

const isPublic = (page: string) =>
  publicAreas.some((area) => (area.endsWith("/") ? page.startsWith(area) : page === area));

describe("permissions table: every private route is guarded", () => {
  it.each(pages.filter((page) => !isPublic(page)))("%s", (page) => {
    expect(sources(page)).toContain("<RequireAccess");
  });

  it.each(pages.filter((page) => eventAreas.some((area) => page.startsWith(area))))(
    "%s checks the role for this event",
    (page) => {
      expect(readFileSync(join(app, page), "utf8")).toMatch(/access=\{\{\s*tool:/);
    },
  );

  it("found the routes", () => {
    expect(pages.map((page) => relative(".", page)).length).toBeGreaterThan(30);
  });
});

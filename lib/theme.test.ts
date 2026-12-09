import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_COLOR } from "./theme";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries(
    [...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
}

const amethyst = block('[data-palette="amethyst"]');
const palettes = {
  amethyst,
  emerald: { ...amethyst, ...block('[data-palette="emerald"]') },
};

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** [text token, background token] pairs the app uses. */
const pairs: [string, string][] = [
  ...["background", "surface", "surface-raised"].flatMap((bg): [string, string][] => [
    ["foreground", bg],
    ["muted", bg],
  ]),
  ...["background", "surface"].flatMap((bg): [string, string][] =>
    ["accent", "side-a", "side-b", "gold", "success", "warning", "danger"].map((fg) => [fg, bg]),
  ),
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["gold-foreground", "gold"],
  ["success-foreground", "success"],
  ["warning-foreground", "warning"],
  ["danger-foreground", "danger"],
];

describe.each(Object.entries(palettes))("Stage Night %s palette", (_name, tokens) => {
  it.each(pairs)("%s on %s passes WCAG AA", (fg, bg) => {
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("theme colour", () => {
  it("matches the default background token", () => {
    expect(THEME_COLOR).toBe(amethyst.background);
  });
});

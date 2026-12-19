import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { battles } from "@/lib/mock/judging";
import { BattleView } from "./battle-view";

const judgeNames = ["Kaizen", "Lumen", "Mira K."];

/** `votes` is what the database has released: null until the round is closed. */
const render = (votes: ("a" | "b" | "tie")[] | null, results: ("a" | "b" | "tie")[]) =>
  renderToStaticMarkup(
    createElement(BattleView, {
      eventName: "Winter Clash 2026",
      battle: battles[0]!,
      round: 1,
      left: 30,
      total: 60,
      results,
      // The screen is handed votes only once the round is closed, so before that it has none to show.
      judges: judgeNames.map((name, i) => ({ name, vote: votes?.[i] })),
      shown: votes !== null,
      upNext: { title: "Blaze vs Echo", note: "Semi 1" },
      follow: "battlekrew.app/live",
    }),
  );

describe("LIVE-2 / BAT-3 the battle screen never shows a vote before the reveal", () => {
  it("shows three hidden judge cards and no round result until revealed", () => {
    const html = render(null, []);
    expect(html.match(/· · ·/g)).toHaveLength(3);
    expect(html).not.toMatch(/wins round/);
  });

  it("shows each judge's pick and the round winner after the reveal", () => {
    const html = render(["a", "b", "a"], ["a"]);
    expect(html).not.toMatch(/· · ·/);
    expect(html).toMatch(/Raze wins round 1/i);
  });

  it("says a tied round needs an extension round", () => {
    expect(render(["a", "b", "tie"], ["tie"])).toMatch(/Tied: extension round/);
  });
});

describe("LIVE-2 a battle the organizer team decided with no round played", () => {
  const decided = (judges: { name: string; vote?: "a" | "b" | "tie" }[], results: ("a" | "b")[]) =>
    renderToStaticMarkup(
      createElement(BattleView, {
        eventName: "Winter Clash 2026",
        battle: battles[0]!,
        round: 1,
        left: null,
        total: 60,
        results,
        judges,
        shown: true,
        winner: "Raze",
        upNext: null,
        follow: "battlekrew.app/live",
      }),
    );

  it('names the winner without a 0-0 score or "judges are voting"', () => {
    const html = decided([], []);
    expect(html).toMatch(/Raze wins the battle/);
    expect(html).toMatch(/DECIDED BY THE HOST/);
    expect(html).not.toMatch(/JUDGES ARE VOTING/);
    expect(html).not.toMatch(/Rounds won/);
  });

  it("keeps the score when rounds were played", () => {
    const html = decided([{ name: "Kaizen", vote: "a" }], ["a", "a"]);
    expect(html).toMatch(/Rounds won/);
    expect(html).not.toMatch(/DECIDED BY THE HOST/);
  });
});

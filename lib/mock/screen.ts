// Sample bracket result and champion for the projector preview. The live screen builds the same
// shape from the database (lib/screen/champion.ts).
import type { ChampMatch, ChampionData } from "@/lib/screen/champion";

export const championBracket: readonly { name: string; matches: readonly ChampMatch[] }[] = [
  {
    name: "Quarter",
    matches: [
      { a: "Kid Flux", b: "Sly", winsA: 2, winsB: 0 },
      { a: "Tempo", b: "Viper", winsA: 1, winsB: 2 },
      { a: "Raze", b: "Nova", winsA: 2, winsB: 1 },
      { a: "Blaze", b: "Echo", winsA: 0, winsB: 2 },
    ],
  },
  {
    name: "Semi",
    matches: [
      { a: "Kid Flux", b: "Viper", winsA: 2, winsB: 1 },
      { a: "Raze", b: "Echo", winsA: 2, winsB: 0 },
    ],
  },
  { name: "Final", matches: [{ a: "Kid Flux", b: "Raze", winsA: 2, winsB: 1 }] },
];

export const champion = {
  name: "Kid Flux",
  line: "Urban Pulse · Bengaluru",
  facts: [
    { value: "2–1", label: "Final vs Raze" },
    { value: "₹10,000", label: "Prize" },
    { value: "6", label: "Rounds won" },
  ],
  category: "1v1 Breaking · Final result",
  upNext: "Crew 5v5 Final · Rhythm Republic vs Groove Theory",
};

export const upNextBattle = { title: "Blaze vs Echo", note: "Kid Flux vs Viper · Semi 1" };

export const championData: ChampionData = {
  title: champion.category,
  rounds: championBracket,
  champion: { name: champion.name, line: champion.line, facts: champion.facts },
};

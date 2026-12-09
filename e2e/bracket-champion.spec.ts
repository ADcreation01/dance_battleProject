import { expect, test } from "./fixtures";
import { ids } from "./support/db";
import { battlesOf, enterDancers, rpc, seedBracket, signedIn } from "./support/show";

// BAT-2, BAT-3, JDG-3: a Top 8 runs from the first battle to the champion. The host starts each
// battle and moves the rounds on; the judge votes. The winner of each battle must move into the
// right slot of the next round, and the public flow page names the champion.
test("BAT-3 a Top 8 bracket runs to a champion and the flow page shows who it is", async ({
  page,
  clean,
}) => {
  void clean;
  test.setTimeout(180_000);
  const dancers = await enterDancers(8);
  const nameOf = new Map(dancers.map((d) => [d.entryId, d.name]));
  const { stageId, organizer } = await seedBracket(dancers);
  const judge = await signedIn("judge");

  // 8 entries: slots 0-3 first round, 4-5 semi-finals, 6 final.
  let battles = await battlesOf(stageId);
  expect(battles).toHaveLength(7);
  // BAT-2: standard seeding, 1v8, 4v5, 2v7, 3v6.
  const seedOf = (entryId: string | null) => dancers.findIndex((d) => d.entryId === entryId) + 1;
  expect(battles.slice(0, 4).map((b) => [seedOf(b.entry_a), seedOf(b.entry_b)])).toEqual([
    [1, 8],
    [4, 5],
    [2, 7],
    [3, 6],
  ]);

  const nextSlot = (slot: number) => (slot < 4 ? 4 + Math.floor(slot / 2) : slot < 6 ? 6 : null);
  const sideOf = (slot: number) => (slot % 2 === 0 ? "entry_a" : "entry_b");

  for (let slot = 0; slot < 7; slot++) {
    battles = await battlesOf(stageId);
    const battle = battles[slot]!;
    expect(battle.entry_a, `slot ${slot} has both sides`).not.toBeNull();
    expect(battle.entry_b).not.toBeNull();
    // Alternate the winning side so the path through the bracket is not just the top seed.
    const choice = slot % 2 === 0 ? "b" : "a";
    const winner = choice === "a" ? battle.entry_a! : battle.entry_b!;

    await rpc(organizer, "start_battle", { p_battle: battle.id });
    for (let round = 1; round <= 9; round++) {
      const sent = (await rpc(judge, "submit_vote", {
        p_battle: battle.id,
        p_round: round,
        p_choice: choice,
        p_client_id: crypto.randomUUID(),
      })) as { status: string };
      expect(sent.status).toBe("saved");
      const now = (await battlesOf(stageId))[slot]!;
      if (now.status === "decided") break;
      await rpc(organizer, "next_round", { p_battle: battle.id });
    }

    const decided = (await battlesOf(stageId))[slot]!;
    expect(decided.status).toBe("decided");
    expect(decided.winner).toBe(winner);
    const next = nextSlot(slot);
    if (next !== null) {
      // The winner moves up, to side a for even slots and side b for odd ones.
      expect((await battlesOf(stageId))[next]![sideOf(slot)]).toBe(winner);
    }
  }

  const final = (await battlesOf(stageId))[6]!;
  const champion = nameOf.get(final.winner!)!;
  expect(champion).toBeTruthy();

  // SHR-3: the public flow page names the champion (it refreshes every 5 seconds).
  await page.goto(`/flow/${ids.oneVone}`);
  await expect(page.getByText(`Champion: ${champion}`)).toBeVisible({ timeout: 30_000 });
});

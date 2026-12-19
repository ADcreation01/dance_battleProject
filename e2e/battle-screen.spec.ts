import { expect, test } from "./fixtures";
import { ids } from "./support/db";
import { battlesOf, enterDancers, rpc, seedBracket, signedIn } from "./support/show";

// LIVE-1, LIVE-2: the host starts a round clock and the projector counts down from the same end
// time, with no login. A paused clock holds its seconds, and once the round closes and the votes
// are shown the ring goes back to VS.
test("LIVE-2 the battle screen shows the round clock the host starts, holds it when paused", async ({
  page,
  clean,
}) => {
  void clean;
  test.setTimeout(120_000);
  const dancers = await enterDancers(4);
  const { stageId, organizer } = await seedBracket(dancers);
  const judge = await signedIn("judge");
  const battle = (await battlesOf(stageId))[0]!;
  await rpc(organizer, "start_battle", { p_battle: battle.id });

  await page.goto(`/screen/${ids.event}`);
  // No clock yet: the ring only says VS.
  await expect(page.getByText("VS", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("timer")).toHaveCount(0);

  // The host starts a 45 second clock.
  await rpc(organizer, "set_live_state", {
    p_event: ids.event,
    p_patch: {
      screen: "battle",
      timer_ends_at: new Date(Date.now() + 45_000).toISOString(),
      timer_paused_remaining: null,
    },
  });
  const ring = page.getByRole("timer");
  await expect(ring).toBeVisible({ timeout: 15_000 });
  await expect(ring).toContainText(/0:(3\d|4\d)/);

  // Paused: it keeps the seconds it was paused at.
  await rpc(organizer, "set_live_state", {
    p_event: ids.event,
    p_patch: { timer_ends_at: null, timer_paused_remaining: 17 },
  });
  await expect(ring).toContainText("0:17", { timeout: 15_000 });
  await page.waitForTimeout(2000);
  await expect(ring).toContainText("0:17");

  // The only judge votes, the round closes and the votes are shown: the clock goes away.
  await rpc(judge, "submit_vote", {
    p_battle: battle.id,
    p_round: 1,
    p_choice: "a",
    p_client_id: crypto.randomUUID(),
  });
  await expect(page.getByRole("timer")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText("VS", { exact: true })).toBeVisible();
});

test("LIVE-1 the control screen starts the round clock of a bracket battle and the projector counts it", async ({
  as,
  page,
  clean,
}) => {
  void clean;
  test.setTimeout(120_000);
  const dancers = await enterDancers(4);
  const { stageId, organizer } = await seedBracket(dancers);
  const battle = (await battlesOf(stageId))[0]!;
  await rpc(organizer, "start_battle", { p_battle: battle.id });

  const control = await as("organizer");
  await control.goto(`/control/${ids.event}`);
  await control.getByRole("button", { name: "Start 1:00 clock" }).click();
  await expect(control.getByText(/Running · 0:[0-5]\d left/)).toBeVisible({ timeout: 15_000 });

  await page.goto(`/screen/${ids.event}`);
  await expect(page.getByRole("timer")).toContainText(/0:[0-5]\d/, { timeout: 20_000 });

  await control.getByRole("button", { name: "Pause" }).click();
  await expect(control.getByText(/Paused at 0:/)).toBeVisible({ timeout: 15_000 });
  await control.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("timer")).toHaveCount(0, { timeout: 15_000 });
});

// LIVE-2: the organizer team names a winner with no round played. The screen names the winner and
// does not claim a 0-0 score or that judges are still voting.
test("LIVE-2 a winner named by the organizer shows no 0-0 score and no voting message", async ({
  page,
  clean,
}) => {
  void clean;
  test.setTimeout(120_000);
  const dancers = await enterDancers(4);
  const nameOf = new Map(dancers.map((d) => [d.entryId, d.name]));
  const { stageId, organizer } = await seedBracket(dancers);
  const battle = (await battlesOf(stageId))[0]!;
  await rpc(organizer, "start_battle", { p_battle: battle.id });
  await rpc(organizer, "decide_battle", { p_battle: battle.id, p_winner: battle.entry_a });

  await page.goto(`/screen/${ids.event}`);
  await expect(page.getByText(`${nameOf.get(battle.entry_a!)!} wins the battle`)).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText("DECIDED BY THE HOST")).toBeVisible();
  await expect(page.getByText("JUDGES ARE VOTING")).toHaveCount(0);
  await expect(page.getByLabel("Rounds won")).toHaveCount(0);
});

// LIVE-3: the host puts the bracket on the projector. While a battle is still to come it shows who
// is through and "To be decided"; once the final is decided it names the champion.
test("LIVE-3 the Bracket button puts the bracket on the screen and it names the champion", async ({
  as,
  page,
  clean,
}, testInfo) => {
  void clean;
  test.setTimeout(180_000);
  const dancers = await enterDancers(4);
  const nameOf = new Map(dancers.map((d) => [d.entryId, d.name]));
  const { stageId, organizer } = await seedBracket(dancers);
  const judge = await signedIn("judge");

  // Semi-final 1 is decided, semi-final 2 is next.
  const play = async (slot: number, choice: "a" | "b") => {
    const battle = (await battlesOf(stageId))[slot]!;
    await rpc(organizer, "start_battle", { p_battle: battle.id });
    for (let round = 1; round <= 3; round++) {
      await rpc(judge, "submit_vote", {
        p_battle: battle.id,
        p_round: round,
        p_choice: choice,
        p_client_id: crypto.randomUUID(),
      });
      if ((await battlesOf(stageId))[slot]!.status === "decided") break;
      await rpc(organizer, "next_round", { p_battle: battle.id });
    }
    expect((await battlesOf(stageId))[slot]!.status).toBe("decided");
  };
  await play(0, "a");

  const control = await as("organizer");
  await control.goto(`/control/${ids.event}`);
  await control.getByRole("button", { name: "Bracket", exact: true }).click();

  await page.goto(`/screen/${ids.event}`);
  await expect(page.getByRole("region", { name: "Semi" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("region", { name: "Final" })).toBeVisible();
  await expect(page.getByText("To be decided")).toBeVisible();
  const first = (await battlesOf(stageId))[0]!;
  await expect(page.getByRole("region", { name: "Semi" })).toContainText(
    nameOf.get(first.winner!)!,
  );

  await play(1, "b");
  await play(2, "a");
  // Starting a battle puts the battle back on the screen, so the host taps Bracket after the final.
  await control.getByRole("button", { name: "Bracket", exact: true }).click();
  const final = (await battlesOf(stageId))[2]!;
  const champion = nameOf.get(final.winner!)!;
  await expect(page.getByText("Congratulations, " + champion)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("To be decided")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("champion.png") });
});

// LIVE-2: between battles the screen says what is next and shows a code to follow on a phone.
test("LIVE-2 the waiting card names the next battle and shows a QR code to follow", async ({
  page,
  clean,
}) => {
  void clean;
  test.setTimeout(120_000);
  const dancers = await enterDancers(4);
  const nameOf = new Map(dancers.map((d) => [d.entryId, d.name]));
  const { stageId, organizer } = await seedBracket(dancers);
  const first = (await battlesOf(stageId))[0]!;
  await rpc(organizer, "set_live_state", { p_event: ids.event, p_patch: { screen: "waiting" } });

  await page.goto(`/screen/${ids.event}`);
  const next = page.getByRole("region", { name: "Up next" });
  await expect(next).toBeVisible({ timeout: 20_000 });
  await expect(next).toContainText(nameOf.get(first.entry_a!)!);
  await expect(next).toContainText(nameOf.get(first.entry_b!)!);
  await expect(page.getByRole("img", { name: /Scan to open .*\/live\// })).toBeVisible();
  await expect(page.getByText("Next up soon")).toHaveCount(0);

  // The first battle is on stage and then done: the next ready battle is the one "up next".
  await rpc(organizer, "start_battle", { p_battle: first.id });
  await rpc(organizer, "set_live_state", { p_event: ids.event, p_patch: { screen: "waiting" } });
  const second = (await battlesOf(stageId))[1]!;
  await expect(next).toContainText(nameOf.get(second.entry_a!)!, { timeout: 20_000 });
});

test("LIVE-2 the waiting card says so plainly when no battle is lined up", async ({
  page,
  clean,
}) => {
  void clean;
  const organizer = await signedIn("organizer");
  await rpc(organizer, "set_live_state", { p_event: ids.event, p_patch: { screen: "waiting" } });
  await page.goto(`/screen/${ids.event}`);
  await expect(page.getByText("Back in a moment")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("region", { name: "Up next" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Scan to open/ })).toBeVisible();
});

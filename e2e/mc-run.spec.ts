import { expect, test } from "./fixtures";
import { admin, ids, must } from "./support/db";
import { battlesOf, enterDancers, rpc, seedBracket, signedIn } from "./support/show";

// LIVE-5: the MC page lists the run in order and one button completes the current item and goes
// next, for a bracket, an audition and a solo stage. Setup that is not under test uses the same SQL
// functions the app does; every move the MC makes goes through the page.
const go = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: "Complete and go next" });

test("LIVE-5 the MC runs a bracket: start, rounds, result, next battle, with an undo", async ({
  as,
  clean,
}) => {
  void clean;
  test.setTimeout(180_000);
  const dancers = await enterDancers(4);
  const { stageId } = await seedBracket(dancers);
  const judge = await signedIn("judge");
  const page = await as("organizer");
  const [first, second] = await battlesOf(stageId);

  await page.goto(`/mc/${ids.event}`);
  const list = page.getByRole("list", { name: "Run of show" });
  await expect(list).toContainText("E2E Dancer 1 vs E2E Dancer 4", { timeout: 30_000 });
  await expect(list).toContainText("E2E Dancer 2 vs E2E Dancer 3");

  // The 3 second undo bar replaces a confirm dialog: Undo cancels before anything is written.
  await go(page).click();
  // The bar names what is about to start, not just "Go next".
  await expect(page.getByRole("status").filter({ hasText: "Undo" })).toContainText(
    "Start E2E Dancer 1 vs E2E Dancer 4",
  );
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForTimeout(3500);
  expect((await battlesOf(stageId))[0]!.status).toBe("pending");

  await go(page).click();
  await expect
    .poll(async () => (await battlesOf(stageId))[0]!.status, { timeout: 15_000 })
    .toBe("live");
  const now = page.getByRole("region", { name: "On now" });
  await expect(now).toContainText("E2E Dancer 1 vs E2E Dancer 4");
  await expect(now).toContainText("Round 1 of 2");
  // Judges are still voting: the button cannot be pressed.
  await expect(page.getByRole("button", { name: "Waiting for judges" })).toBeDisabled();

  const vote = (round: number) =>
    rpc(judge, "submit_vote", {
      p_battle: first!.id,
      p_round: round,
      p_choice: "a",
      p_client_id: crypto.randomUUID(),
    });
  await vote(1);
  await expect(go(page)).toBeEnabled({ timeout: 15_000 });
  // The MC can announce the round: who took it and the score.
  await expect(now).toContainText("Round 1 to E2E Dancer 1 · score 1–0", { timeout: 15_000 });
  await go(page).click();
  // The next round starts once the undo bar has run out; a vote sent before then would be late.
  await expect
    .poll(
      async () =>
        (await must(admin().from("battles").select("current_round").eq("id", first!.id).single()))
          .current_round,
      { timeout: 15_000 },
    )
    .toBe(2);
  await vote(2);

  // Decided by the votes: the result shows, and the button starts the next battle.
  await expect(list).toContainText("E2E Dancer 1 beat E2E Dancer 4 2–0", { timeout: 15_000 });
  await expect(go(page)).toBeEnabled();
  await go(page).click();
  await expect
    .poll(async () => (await battlesOf(stageId))[1]!.status, { timeout: 15_000 })
    .toBe("live");
  expect(second!.id).toBeTruthy();
  await expect(now).toContainText("E2E Dancer 2 vs E2E Dancer 3");

  // The page fits a phone: nothing runs off the side.
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
});

test("LIVE-5 the MC runs an audition artist by artist and the page moves on at the end", async ({
  as,
  clean,
}) => {
  void clean;
  test.setTimeout(150_000);
  const db = admin();
  try {
    await must(
      db.from("categories").update({ format: "audition" }).eq("id", ids.solo).select("id").single(),
    );
    await enterDancers(2, ids.solo);
    const stage = await must(
      db
        .from("stages")
        .insert({ category_id: ids.solo, kind: "prelim", position: 0 })
        .select("id")
        .single(),
    );
    const page = await as("organizer");
    await page.goto(`/mc/${ids.event}`);
    const statuses = async () =>
      (await must(db.from("entries").select("queue_status").eq("category_id", ids.solo)))
        .map((e) => e.queue_status)
        .sort();
    const stageStatus = async () =>
      (await must(db.from("stages").select("status").eq("id", stage.id).single())).status;

    await expect(page.getByRole("list", { name: "Run of show" })).toContainText(
      "Solo Stage · Audition",
      {
        timeout: 30_000,
      },
    );
    await go(page).click();
    await expect.poll(statuses, { timeout: 15_000 }).toEqual(["on_stage", "waiting"]);
    await expect(page.getByRole("region", { name: "On now" })).toContainText("On stage");

    await expect(page.getByText("Done, next artist")).toBeVisible({ timeout: 15_000 });
    await go(page).click();
    await expect.poll(statuses, { timeout: 15_000 }).toEqual(["done", "on_stage"]);

    await expect(page.getByText("Finish audition")).toBeVisible({ timeout: 15_000 });
    await go(page).click();
    await expect.poll(statuses, { timeout: 15_000 }).toEqual(["done", "done"]);
    await expect.poll(stageStatus, { timeout: 15_000 }).toBe("done");
    await expect(page.getByRole("button", { name: "Show finished" })).toBeDisabled({
      timeout: 15_000,
    });
  } finally {
    await must(
      db.from("categories").update({ format: "solo_stage" }).eq("id", ids.solo).select("id"),
    );
  }
});

test("LIVE-5 the MC opens a solo stage and closes scoring", async ({ as, clean }) => {
  void clean;
  test.setTimeout(120_000);
  const db = admin();
  await enterDancers(2, ids.solo);
  const stage = await must(
    db
      .from("stages")
      .insert({ category_id: ids.solo, kind: "prelim", position: 0 })
      .select("id")
      .single(),
  );
  const status = async () =>
    (await must(db.from("stages").select("status").eq("id", stage.id).single())).status;
  const page = await as("organizer");
  await page.goto(`/mc/${ids.event}`);

  await expect(page.getByRole("list", { name: "Run of show" })).toContainText(
    "Solo Stage · Solo stage",
    {
      timeout: 30_000,
    },
  );
  await go(page).click();
  await expect.poll(status, { timeout: 15_000 }).toBe("live");
  await expect(page.getByText("Close scoring")).toBeVisible({ timeout: 15_000 });
  // While judges score, the card says so and how many have finished, not "waiting for the next one".
  const card = page.getByRole("region", { name: "On now" });
  await expect(card).toContainText("Scoring is open", { timeout: 15_000 });
  await expect(card).toContainText(/judges? (finished|yet|have)/, { timeout: 15_000 });
  await go(page).click();
  await expect.poll(status, { timeout: 15_000 }).toBe("done");
  await expect(page.getByRole("button", { name: "Show finished" })).toBeDisabled({
    timeout: 15_000,
  });
  await expect(card).not.toContainText("The show has not started.");
});

test("LIVE-5 the MC page is in the phone tab bar and the pill does not read Audience", async ({
  as,
  clean,
}) => {
  void clean;
  const page = await as("organizer");
  await page.goto(`/mc/${ids.event}`);
  await expect(page.getByRole("button", { name: /Switch role/ })).toContainText("Organizer", {
    timeout: 30_000,
  });
  const phone = (page.viewportSize()?.width ?? 0) < 1024;
  const nav = page.getByRole("navigation", { name: phone ? "Main" : "Event" });
  await expect(
    nav.getByRole("link", { name: phone ? "MC" : "MC page", exact: true }),
  ).toBeVisible();
});

test("LIVE-5 a person with no event role cannot open the MC page", async ({ as }) => {
  const page = await as("dancer");
  await page.goto(`/mc/${ids.event}`);
  await expect(page.getByRole("button", { name: "Complete and go next" })).toHaveCount(0);
  await expect(page.getByText(/Ask the event organizer/)).toBeVisible({ timeout: 30_000 });
});

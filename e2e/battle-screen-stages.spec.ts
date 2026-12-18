import { expect, test } from "./fixtures";
import { admin, ids, must } from "./support/db";
import { enterDancers, rpc, signedIn } from "./support/show";

// AUD-1, STG-4, LIVE-2: the projector follows an audition and a solo stage with no login. It shows
// the artist the host called and their clock, and for a solo stage it keeps the scores private
// until the organizer publishes them.
const criteria = [
  { name: "Technique", weight: 2, max: 10 },
  { name: "Musicality", weight: 1, max: 10 },
];

test("AUD-1 the battle screen shows the artist the host calls and their clock", async ({
  page,
  clean,
}) => {
  void clean;
  test.setTimeout(120_000);
  const db = admin();
  const before = await must(db.from("categories").select("judging").eq("id", ids.solo).single());
  try {
    await must(
      db
        .from("categories")
        .update({ judging: { decision_type: "pass_fail", performance_seconds: 90 } })
        .eq("id", ids.solo)
        .select("id")
        .single(),
    );
    const dancers = await enterDancers(3, ids.solo);
    const stage = await must(
      db
        .from("stages")
        .insert({ category_id: ids.solo, kind: "prelim", position: 0, status: "live" })
        .select("id")
        .single(),
    );
    const organizer = await signedIn("organizer");
    await rpc(organizer, "set_live_state", {
      p_event: ids.event,
      p_patch: { screen: "audition", category_id: ids.solo, entry_id: null },
    });

    await page.goto(`/screen/${ids.event}`);
    await expect(page.getByText("Next artist coming up")).toBeVisible({ timeout: 20_000 });

    // The host calls the first artist: their name and a 90 second clock.
    await rpc(organizer, "call_next_audition", { p_stage: stage.id });
    const first = (
      await must(db.from("entries").select("id, queue_status").eq("category_id", ids.solo))
    ).find((e) => e.queue_status === "on_stage")!;
    const name = dancers.find((d) => d.entryId === first.id)!.name;
    await expect(page.getByText("ON STAGE")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole("timer")).toContainText(/1:(2\d|30)/);
    // The running order is private: no "up next" list and no scores on this screen.
    await expect(page.getByRole("complementary", { name: "Up next" })).toHaveCount(0);
    await expect(page.getByText("3 artists in this audition")).toBeVisible();
  } finally {
    await must(
      db.from("categories").update({ judging: before.judging }).eq("id", ids.solo).select("id"),
    );
  }
});

test("STG-4 a solo stage keeps scores private, then lists the placements once published", async ({
  page,
  clean,
}) => {
  void clean;
  test.setTimeout(120_000);
  const db = admin();
  const before = await must(db.from("categories").select("judging").eq("id", ids.solo).single());
  try {
    await must(
      db
        .from("categories")
        .update({ judging: { method: "score", criteria, drop_high_low: false, judges: 1 } })
        .eq("id", ids.solo)
        .select("id")
        .single(),
    );
    const [a, b] = await enterDancers(2, ids.solo);
    const stage = await must(
      db
        .from("stages")
        .insert({ category_id: ids.solo, kind: "prelim", position: 0, status: "live" })
        .select("id")
        .single(),
    );
    const organizer = await signedIn("organizer");
    const judge = await signedIn("judge");
    await rpc(organizer, "set_live_state", {
      p_event: ids.event,
      p_patch: { screen: "score", category_id: ids.solo, entry_id: null },
    });
    for (const [dancer, t, m] of [
      [a!, 9, 9],
      [b!, 5, 5],
    ] as const) {
      await rpc(judge, "submit_scores", {
        p_entry: dancer.entryId,
        p_stage: stage.id,
        p_scores: { Technique: t, Musicality: m },
        p_client_id: crypto.randomUUID(),
      });
    }

    await page.goto(`/screen/${ids.event}`);
    // Scored but not published: the screen says the judges are scoring and shows no names or scores.
    await expect(page.getByText("JUDGES ARE SCORING")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(a!.name)).toHaveCount(0);

    // The organizer publishes the placements: the screen lists them, best first.
    await must(
      db.from("categories").update({ results_mode: "placements" }).eq("id", ids.solo).select("id"),
    );
    const results = page.getByRole("region", { name: "Results" });
    await expect(results).toBeVisible({ timeout: 20_000 });
    await expect(results.getByRole("listitem").first()).toContainText(a!.name);
    await expect(results.getByRole("listitem").nth(1)).toContainText(b!.name);
    await expect(page.getByText("JUDGES ARE SCORING")).toHaveCount(0);
  } finally {
    await must(
      db
        .from("categories")
        .update({ judging: before.judging, results_mode: "none" })
        .eq("id", ids.solo)
        .select("id"),
    );
  }
});

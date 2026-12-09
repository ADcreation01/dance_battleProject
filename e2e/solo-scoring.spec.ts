import { expect, test } from "./fixtures";
import { admin, ids, must } from "./support/db";
import { addJudges, enterDancers, rpc, signedIn } from "./support/show";

// JDG-4, STG-2, STG-3: five judges score a solo stage. The highest and the lowest sheet of each
// dancer are dropped. The seeded judge scores one dancer on the phone screen; the other sheets are
// sent with the same SQL function the screen calls (the other four judges have no phone here).
const criteria = [
  { name: "Technique", weight: 2, max: 10 },
  { name: "Musicality", weight: 1, max: 10 },
];

test("STG-3 five judges score a solo stage and the ranking drops the high and low sheet", async ({
  as,
  clean,
}) => {
  void clean;
  const db = admin();
  const before = await must(db.from("categories").select("judging").eq("id", ids.solo).single());
  try {
    await must(
      db
        .from("categories")
        .update({ judging: { method: "score", criteria, drop_high_low: true, judges: 5 } })
        .eq("id", ids.solo)
        .select("id")
        .single(),
    );
    const [a, b, c] = await enterDancers(3, ids.solo);
    const stage = await must(
      db
        .from("stages")
        .insert({ category_id: ids.solo, kind: "prelim", position: 0, status: "live" })
        .select("id")
        .single(),
    );

    // Sheets are (Technique, Musicality); total = 2 x Technique + Musicality.
    //   A: 30, 18, 18, 18, 18 -> drop 30 and 18 -> 18   (20.4 if nothing were dropped)
    //   B: 19 from everyone   -> 19
    //   C: 15 from everyone   -> 15
    // So B wins only because A's one big sheet is dropped. Without dropping, A would win.
    const extra = await addJudges(4);
    const seeded = await signedIn("judge");
    for (const [dancer, t, m] of [
      [b!, 6, 7],
      [c!, 5, 5],
    ] as const) {
      await rpc(seeded, "submit_scores", {
        p_entry: dancer.entryId,
        p_stage: stage.id,
        p_scores: { Technique: t, Musicality: m },
        p_client_id: crypto.randomUUID(),
      });
    }
    for (const email of extra) {
      const judge = await signedIn(email);
      for (const [dancer, t, m] of [
        [a!, 6, 6],
        [b!, 6, 7],
        [c!, 5, 5],
      ] as const) {
        await rpc(judge, "submit_scores", {
          p_entry: dancer.entryId,
          p_stage: stage.id,
          p_scores: { Technique: t, Musicality: m },
          p_client_id: crypto.randomUUID(),
        });
      }
    }

    // The host puts the stage on the judges' screens; the seeded judge scores dancer A at 10 and 10.
    const organizer = await signedIn("organizer");
    await rpc(organizer, "set_live_state", {
      p_event: ids.event,
      p_patch: { screen: "score", category_id: ids.solo },
    });
    const judge = await as("judge");
    await judge.goto(`/judge/${ids.event}`);
    await expect(judge.getByText(a!.name).first()).toBeVisible();
    await judge.getByRole("button", { name: "Technique 10" }).click();
    await judge.getByRole("button", { name: "Musicality 10" }).click();
    await judge.getByRole("button", { name: /^Submit/ }).click();
    await expect(judge.getByText(`Scores saved for ${a!.name}`)).toBeVisible();
    await expect(judge.getByRole("heading", { name: "All entries scored" })).toBeVisible({
      timeout: 20_000,
    });
    await expect
      .poll(async () => {
        const { count } = await db
          .from("scores")
          .select("id", { count: "exact", head: true })
          .eq("stage_id", stage.id)
          .eq("entry_id", a!.entryId);
        return count;
      })
      .toBe(10); // five judges x two criteria

    const ranking = (await rpc(organizer, "compute_stage_ranking", {
      p_stage: stage.id,
    })) as { name: string; place: number; total: number; tied: boolean }[];
    expect(ranking.map((r) => [r.name, r.place, Number(r.total)])).toEqual([
      [b!.name, 1, 19],
      [a!.name, 2, 18],
      [c!.name, 3, 15],
    ]);
    expect(ranking.some((r) => r.tied)).toBe(false);
  } finally {
    await db.from("categories").update({ judging: before.judging }).eq("id", ids.solo);
  }
});

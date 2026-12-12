import { expect, test } from "./fixtures";
import { admin, ids, must } from "./support/db";

// EVT-2: the event page explains how each category is judged, in plain English, and shows the
// organizer's own note under it. Audience tickets have nothing to judge, so they are not listed.
test("EVT-2 the event page explains how each category is judged and shows the organizer's note", async ({
  page,
}, testInfo) => {
  const rows = await must(
    admin().from("categories").select("id, judging").eq("event_id", ids.event).order("position"),
  );
  const target = rows.find((r) => (r.judging as { method?: string }).method === "vote") ?? rows[0]!;
  const original = target.judging;
  const note = "Judges reward originality. Bring your own music on a USB drive.";
  await must(
    admin()
      .from("categories")
      .update({
        judging: {
          ...(original as object),
          description: note,
          prizes: ["₹10,000 and a trophy", "₹5,000", ""],
        },
      })
      .eq("id", target.id)
      .select("id"),
  );
  try {
    await page.goto("/event/winter-clash-2026");
    // The event page is cached for a few seconds, so reload until the note shows.
    await expect(async () => {
      await page.reload();
      await expect(page.getByText(note)).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 40_000 });
    const section = page.getByRole("heading", { name: "How it is judged" });
    await expect(section).toBeVisible();
    await expect(page.getByText(/judges? sits? on the panel/).first()).toBeVisible();
    await expect(page.getByText("WINNER PRIZES")).toBeVisible();
    await expect(page.getByText("₹10,000 and a trophy")).toBeVisible();
    await expect(page.getByText("2nd place")).toBeVisible();
    // No third prize was set, so no empty line for it.
    await expect(page.getByText("3rd place")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("how-judged.png"), fullPage: true });
  } finally {
    await must(
      admin().from("categories").update({ judging: original }).eq("id", target.id).select("id"),
    );
  }
});

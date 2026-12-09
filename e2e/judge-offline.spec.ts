import { expect, test } from "./fixtures";
import { admin, ids } from "./support/db";
import { battlesOf, enterDancers, rpc, seedBracket } from "./support/show";

// JDG-3, JDG-7: a judge taps a side with no network. The vote is kept on the phone, the dot turns
// amber, and when the network is back the vote reaches the server once.
test("JDG-7 a vote tapped offline is saved on the phone and sent when the network returns", async ({
  as,
  clean,
}) => {
  void clean;
  const dancers = await enterDancers(4);
  const { stageId, organizer } = await seedBracket(dancers);
  const [first] = await battlesOf(stageId);
  await rpc(organizer, "start_battle", { p_battle: first!.id });

  const judge = await as("judge");
  await judge.goto(`/judge/${ids.event}`);
  const sideA = judge.getByRole("button", { name: /E2E Dancer 1/ });
  await expect(sideA).toBeVisible();
  await expect(judge.getByRole("status").filter({ hasText: "Synced" })).toBeVisible();

  // Offline: the tap answers at once and the vote waits in the outbox.
  await judge.context().setOffline(true);
  await sideA.click();
  await expect(sideA).toHaveAttribute("aria-pressed", "true");
  await expect(judge.getByRole("status").filter({ hasText: /Offline · 1 queued/ })).toBeVisible();
  const { count: whileOffline } = await admin()
    .from("votes")
    .select("id", { count: "exact", head: true })
    .eq("battle_id", first!.id);
  expect(whileOffline).toBe(0);

  // Back online: the outbox empties within the 3 second retry and the server has the one vote.
  await judge.context().setOffline(false);
  await expect(judge.getByRole("status").filter({ hasText: "Synced" })).toBeVisible({
    timeout: 20_000,
  });
  await expect
    .poll(async () => {
      const { data } = await admin().from("votes").select("choice").eq("battle_id", first!.id);
      return data?.map((v) => v.choice);
    })
    .toEqual(["a"]);
});

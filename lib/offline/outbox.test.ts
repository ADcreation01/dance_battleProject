import { describe, expect, it } from "vitest";
import { createMemoryStore, createOutbox, type OutboxItem } from "./outbox";

function setup(options: { failing?: () => boolean } = {}) {
  let time = 1000;
  let n = 0;
  const sent: OutboxItem[] = [];
  const store = createMemoryStore();
  const outbox = createOutbox({
    store,
    now: () => time,
    newId: () => `id-${++n}`,
    send: async (item) => {
      if (options.failing?.()) throw new Error("offline");
      sent.push(item);
    },
  });
  return { outbox, store, sent, tick: (ms: number) => (time += ms) };
}

describe("JDG-3 vote saved locally first", () => {
  it("counts the vote as queued the moment it is enqueued, without any network", () => {
    const { outbox, sent } = setup();
    outbox.enqueue("vote", { choice: "a" });
    expect(outbox.getSnapshot().queued).toBe(1);
    expect(sent).toEqual([]);
  });

  it("does not send during the 3 second undo window", async () => {
    const { outbox, sent, tick } = setup();
    outbox.enqueue("vote", { choice: "a" });
    tick(2999);
    await outbox.flush();
    expect(sent).toEqual([]);
    tick(1);
    await outbox.flush();
    expect(sent.map((i) => i.clientId)).toEqual(["id-1"]);
    expect(outbox.getSnapshot().queued).toBe(0);
  });

  it("takes a vote back with undo inside the window, and nothing is ever sent", async () => {
    const { outbox, sent, store, tick } = setup();
    const item = outbox.enqueue("vote", { choice: "a" });
    tick(1500);
    expect(outbox.undo(item.clientId)).toBe(true);
    tick(5000);
    await outbox.flush();
    expect(sent).toEqual([]);
    expect(outbox.getSnapshot().queued).toBe(0);
    expect(await store.all()).toEqual([]);
  });

  it("refuses an undo once the vote is locked", () => {
    const { outbox, tick } = setup();
    const item = outbox.enqueue("vote", { choice: "a" });
    tick(3000);
    expect(outbox.undo(item.clientId)).toBe(false);
    expect(outbox.getSnapshot().queued).toBe(1);
  });

  it("gives every vote its own clientId", () => {
    const { outbox } = setup();
    const a = outbox.enqueue("vote", { choice: "a" });
    const b = outbox.enqueue("vote", { choice: "a" });
    expect(a.clientId).not.toBe(b.clientId);
  });
});

describe("JDG-7 works without a network", () => {
  it("keeps items while offline and sends each exactly once after reconnecting, in order", async () => {
    let offline = true;
    const { outbox, sent, tick } = setup({ failing: () => offline });
    outbox.enqueue("vote", { round: 1 });
    tick(10);
    outbox.enqueue("vote", { round: 2 });
    tick(4000);
    await outbox.flush();
    await outbox.flush();
    expect(sent).toEqual([]);
    expect(outbox.getSnapshot().queued).toBe(2);

    offline = false;
    await outbox.flush();
    await outbox.flush();
    expect(sent.map((i) => i.payload.round)).toEqual([1, 2]);
    expect(outbox.getSnapshot().queued).toBe(0);
  });

  it("stops at the first failure so votes never arrive out of order", async () => {
    let failOnce = true;
    const { outbox, sent, tick } = setup({
      failing: () => {
        const fail = failOnce;
        failOnce = false;
        return fail;
      },
    });
    outbox.enqueue("vote", { round: 1 });
    tick(10);
    outbox.enqueue("vote", { round: 2 });
    tick(4000);
    await outbox.flush();
    expect(sent).toEqual([]);
    await outbox.flush();
    expect(sent.map((i) => i.payload.round)).toEqual([1, 2]);
  });

  it("restores unsent items after the page is closed and reopened", async () => {
    const first = setup();
    first.outbox.enqueue("score", { total: 36 });
    await Promise.resolve();

    let n = 100;
    const sent: OutboxItem[] = [];
    const reopened = createOutbox({
      store: first.store,
      now: () => 10_000,
      newId: () => `id-${++n}`,
      send: async (item) => void sent.push(item),
    });
    await reopened.load();
    expect(reopened.getSnapshot().queued).toBe(1);
    await reopened.flush();
    expect(sent.map((i) => i.payload)).toEqual([{ total: 36 }]);
  });

  it("still queues the vote when saving to disk fails", async () => {
    const outbox = createOutbox({
      store: {
        all: async () => [],
        put: async () => {
          throw new Error("disk full");
        },
        remove: async () => {},
      },
      send: async () => {},
    });
    outbox.enqueue("vote", { choice: "tie" });
    await Promise.resolve();
    expect(outbox.getSnapshot().queued).toBe(1);
  });

  it("does not send twice when two syncs overlap", async () => {
    const { outbox, sent, tick } = setup();
    outbox.enqueue("vote", {});
    tick(4000);
    await Promise.all([outbox.flush(), outbox.flush()]);
    expect(sent).toHaveLength(1);
  });
});

// The judge's outbox (JDG-3, JDG-7). Every vote and score is saved here first, so the screen
// never waits for the network. Items go to the server after a short lock window (the 3 second
// undo) and are retried until the server accepts them. The server ignores a repeated
// `clientId`, so a retry after a lost reply is safe.

export type OutboxKind = "vote" | "score" | "audition";

export type OutboxItem = {
  clientId: string;
  kind: OutboxKind;
  payload: Record<string, unknown>;
  createdAt: number;
  /** Before this time the judge can still undo, and the item is not sent. */
  lockAt: number;
};

/** Where items survive a closed tab or a dead battery. IndexedDB in the browser. */
export interface OutboxStore {
  all(): Promise<OutboxItem[]>;
  put(item: OutboxItem): Promise<void>;
  remove(clientId: string): Promise<void>;
}

export function createMemoryStore(): OutboxStore {
  const items = new Map<string, OutboxItem>();
  return {
    all: async () => [...items.values()],
    put: async (item) => void items.set(item.clientId, item),
    remove: async (clientId) => void items.delete(clientId),
  };
}

export type OutboxOptions = {
  store: OutboxStore;
  /** Resolve once the server has the item. Reject to try again later. */
  send: (item: OutboxItem) => Promise<void>;
  now?: () => number;
  lockMs?: number;
  newId?: () => string;
  /** Send as soon as the lock window ends, instead of waiting for the next 3 second sync. */
  autoFlush?: boolean;
};

export type OutboxSnapshot = { queued: number };

export function createOutbox({
  store,
  send,
  now = Date.now,
  lockMs = 3000,
  newId = () => crypto.randomUUID(),
  autoFlush = false,
}: OutboxOptions) {
  const items = new Map<string, OutboxItem>();
  const listeners = new Set<() => void>();
  let snapshot: OutboxSnapshot = { queued: 0 };
  let flushing = false;

  function emit() {
    snapshot = { queued: items.size };
    listeners.forEach((listener) => listener());
  }

  const api = {
    /** Brings back what was saved before the page was closed. */
    async load() {
      for (const item of await store.all())
        if (!items.has(item.clientId)) items.set(item.clientId, item);
      emit();
    },

    /** Instant: the item is in memory before this returns. Saving to disk follows. */
    enqueue(kind: OutboxKind, payload: Record<string, unknown>): OutboxItem {
      const createdAt = now();
      const item: OutboxItem = {
        clientId: newId(),
        kind,
        payload,
        createdAt,
        lockAt: createdAt + lockMs,
      };
      items.set(item.clientId, item);
      emit();
      // A full disk must not stop the vote, which is already held in memory.
      void store.put(item).catch(() => {});
      if (autoFlush) setTimeout(() => void api.flush(), lockMs + 25);
      return item;
    },

    /** True if the item was taken back in time. After the lock window it is final. */
    undo(clientId: string): boolean {
      const item = items.get(clientId);
      if (!item || now() >= item.lockAt) return false;
      items.delete(clientId);
      emit();
      void store.remove(clientId).catch(() => {});
      return true;
    },

    /** Sends every locked item, oldest first, and stops at the first failure to keep the order. */
    async flush() {
      if (flushing) return;
      flushing = true;
      try {
        const due = [...items.values()]
          .filter((item) => now() >= item.lockAt)
          .sort((a, b) => a.createdAt - b.createdAt);
        for (const item of due) {
          try {
            await send(item);
          } catch {
            return;
          }
          items.delete(item.clientId);
          emit();
          await store.remove(item.clientId).catch(() => {});
        }
      } finally {
        flushing = false;
      }
    },

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
  };
  return api;
}

export type Outbox = ReturnType<typeof createOutbox>;

/** Tries to send every 3 seconds and whenever the phone comes back online. Returns a stop function. */
export function startSync(outbox: Outbox, intervalMs = 3000) {
  void outbox.flush();
  const timer = setInterval(() => void outbox.flush(), intervalMs);
  const onOnline = () => void outbox.flush();
  window.addEventListener("online", onOnline);
  return () => {
    clearInterval(timer);
    window.removeEventListener("online", onOnline);
  };
}

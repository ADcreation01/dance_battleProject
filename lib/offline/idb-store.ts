// The outbox on IndexedDB, with no library. The architecture names Dexie; this does the same
// job in under 1 KB, which matters on a route with a 120 KB budget. The OutboxStore interface
// is the same, so Dexie can replace it later without touching the outbox.
import { createMemoryStore, type OutboxItem, type OutboxStore } from "./outbox";

const STORE = "outbox";

function open(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { keyPath: "clientId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(
  db: Promise<IDBDatabase>,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return db.then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const request = action(database.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export function createIdbStore(name = "bk-judge"): OutboxStore {
  // Some private browsing modes have no IndexedDB. The outbox still works, until the tab closes.
  if (typeof indexedDB === "undefined") return createMemoryStore();
  const db = open(name);
  return {
    all: () => run<OutboxItem[]>(db, "readonly", (store) => store.getAll()),
    put: (item) => run(db, "readwrite", (store) => store.put(item)).then(() => {}),
    remove: (clientId) => run(db, "readwrite", (store) => store.delete(clientId)).then(() => {}),
  };
}

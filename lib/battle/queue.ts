// LIVE-1 and AUD-1: reordering the up-next list, and the audition queue.

/** Moves one item up (-1) or down (1). Out of range changes nothing. */
export function moveItem<T>(list: readonly T[], index: number, direction: -1 | 1): T[] {
  const to = index + direction;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return next;
}

export type ArtistStatus = "waiting" | "stage" | "done" | "absent";
export type AuditionQueue = {
  order: readonly string[];
  status: Readonly<Record<string, ArtistStatus>>;
};

/** Host taps "Call next": the artist on stage is done and the next waiting one comes up. */
export function callNext(queue: AuditionQueue): AuditionQueue {
  const status = { ...queue.status };
  for (const id of queue.order) if (status[id] === "stage") status[id] = "done";
  const next = queue.order.find((id) => status[id] === "waiting");
  if (next) status[next] = "stage";
  return { order: queue.order, status };
}

/** An absent artist goes to the end of the queue and can be called again if they turn up. */
export function markAbsent(queue: AuditionQueue, id: string): AuditionQueue {
  if (!queue.order.includes(id)) return queue;
  return {
    order: [...queue.order.filter((x) => x !== id), id],
    status: { ...queue.status, [id]: "absent" },
  };
}

/** Puts an absent artist back in line, for when they arrive late. */
export function reinstate(queue: AuditionQueue, id: string): AuditionQueue {
  return queue.status[id] === "absent"
    ? { order: queue.order, status: { ...queue.status, [id]: "waiting" } }
    : queue;
}

export const onStage = (queue: AuditionQueue) =>
  queue.order.find((id) => queue.status[id] === "stage");

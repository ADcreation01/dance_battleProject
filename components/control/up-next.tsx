"use client";

import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { useState } from "react";
import { moveItem } from "@/lib/battle/queue";
import { upNextSeed } from "@/lib/mock/organizer";

/** LIVE-1: the next battles, reordered with the arrows (touch-friendly, no dragging needed). */
export function UpNext() {
  const [items, setItems] = useState(upNextSeed);
  return (
    <section aria-label="Up next">
      <h2 className="text-muted mb-1.5 text-[13px] font-semibold">Up next · reorder</h2>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, i) => (
          <li
            key={item.id}
            className="rounded-control bg-surface flex items-center gap-2 border pl-3"
          >
            <GripVertical aria-hidden className="text-muted size-4 shrink-0" />
            <span className="min-w-0 flex-1 py-2">
              <span className="text-muted block text-[11px]">{item.label}</span>
              <span className="block truncate text-[13px] font-semibold">{item.title}</span>
            </span>
            {(
              [
                [-1, "Move up", ChevronUp],
                [1, "Move down", ChevronDown],
              ] as const
            ).map(([direction, label, Icon]) => (
              <button
                key={label}
                type="button"
                aria-label={`${label}: ${item.title}`}
                disabled={direction === -1 ? i === 0 : i === items.length - 1}
                onClick={() => setItems((current) => moveItem(current, i, direction))}
                className="grid size-11 shrink-0 place-items-center disabled:opacity-30"
              >
                <Icon aria-hidden className="size-5" />
              </button>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

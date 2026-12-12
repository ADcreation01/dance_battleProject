"use client";

// Preview only: the draft is saved in this browser on every change (EVT-1: "draft saves on every
// step"). Step 4 saves it as a draft row in the events table; callers keep using these hooks.
import { useSyncExternalStore } from "react";
import { emptyDraft, newCategory, type EventDraft } from "./draft";

const KEY = "bk-event-draft";
const listeners = new Set<() => void>();
let memory: string | null = null;
let cache: { raw: string; draft: EventDraft } | null = null;
const blank = emptyDraft();

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function snapshot(): EventDraft {
  const raw = readRaw();
  if (raw === null) return blank;
  if (cache?.raw === raw) return cache.draft;
  try {
    const saved = JSON.parse(raw) as Partial<EventDraft>;
    // A draft saved by an older version may lack fields added since: fill them in.
    const categories = (saved.categories ?? []).map((c) => ({
      ...newCategory(c.format, c.id),
      ...c,
    }));
    cache = { raw, draft: { ...blank, ...saved, categories } };
  } catch {
    cache = { raw, draft: blank };
  }
  return cache.draft;
}

function write(draft: EventDraft | null) {
  const raw = draft ? JSON.stringify(draft) : null;
  memory = raw;
  try {
    if (raw) window.localStorage.setItem(KEY, raw);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Kept in memory for this visit.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
};

export const useDraft = () => useSyncExternalStore(subscribe, snapshot, () => blank);

export const updateDraft = (change: (draft: EventDraft) => EventDraft) => write(change(snapshot()));
export const resetDraft = () => write(null);
export const hasSavedDraft = () => readRaw() !== null;

// The poster file picked in step 1. It is too big to keep in the saved draft, so it waits here until
// the event row exists and the file can be uploaded (see lib/data/event-builder.ts).
let posterFile: Blob | null = null;
export const setPendingPoster = (blob: Blob | null) => {
  posterFile = blob;
};
export const pendingPosterFile = () => posterFile;

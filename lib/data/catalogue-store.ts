"use client";

// Events and categories for the screens. With Supabase set up they come from the database (public
// rows only, through row-level security); without it, the sample data. One load per page visit.
import { useSyncExternalStore } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import { categories as mockCategories, events as mockEvents } from "@/lib/mock/data";
import { type Catalogue, fetchCatalogue } from "./catalogue";

const preview: Catalogue = { events: [...mockEvents], categories: [...mockCategories] };
const empty: Catalogue = { events: [], categories: [] };

type State = { ready: boolean; catalogue: Catalogue; failed: boolean };
let state: State = hasSupabase
  ? { ready: false, catalogue: empty, failed: false }
  : { ready: true, catalogue: preview, failed: false };
let started = false;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

export async function refreshCatalogue() {
  if (!hasSupabase) return;
  const catalogue = await fetchCatalogue(await getSupabase());
  set(
    catalogue ? { ready: true, failed: false, catalogue } : { ...state, ready: true, failed: true },
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    void refreshCatalogue();
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useCatalogue() {
  const { ready, failed, catalogue } = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  const { events, categories } = catalogue;
  return {
    ready,
    failed,
    events,
    categories,
    findEvent: (id: string) => events.find((e) => e.id === id),
    findEventBySlug: (slug: string) => events.find((e) => e.slug === slug),
    findCategory: (id: string) => categories.find((c) => c.id === id),
    categoriesOf: (eventId: string) => categories.filter((c) => c.eventId === eventId),
  };
}

export type CatalogueView = ReturnType<typeof useCatalogue>;

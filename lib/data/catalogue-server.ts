// Events and categories for server-rendered public pages (PUB-1, PUB-2). It reads with the
// anonymous key and no cookies, so the pages can be cached for a few seconds and shared by everyone.
// Row-level security already limits this to published events. Without Supabase set up, or if it
// cannot be reached, the pages still render: sample data, or an empty list.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { categories as mockCategories, events as mockEvents } from "@/lib/mock/data";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { type Catalogue, fetchCatalogue } from "./catalogue";
import { type CategoryChampions, championsFromBoard, championsFromFlow } from "./champions-rows";
import { fetchFlow, type FlowCategory } from "./flow-fetch";
import { fetchCrewPage, fetchProfile } from "./people-fetch";
import { fetchScreen } from "./screen-fetch";
import type { ScreenData } from "./screen-rows";
import { toBoard, type PublicResultRow } from "./results-rows";
import type { Board } from "@/lib/mock/show";
import type { Database } from "@/lib/supabase/types";

/** Public pages refresh this often (architecture: 5 second cache). */
export const PUBLIC_REVALIDATE_SECONDS = 5;

export const getCatalogue = cache(async (): Promise<Catalogue> => {
  if (!supabaseUrl || !supabaseKey) {
    return { events: [...mockEvents], categories: [...mockCategories] };
  }
  const db = createClient<Database>(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    return (await fetchCatalogue(db)) ?? { events: [], categories: [] };
  } catch {
    return { events: [], categories: [] };
  }
});

/**
 * A scored category's published results (STG-4), or null while nothing is published. The database
 * only answers once the organizer has published, and only with what they chose to show.
 */
export const getCategoryBoard = cache(async (categoryId: string): Promise<Board | null> => {
  if (!supabaseUrl || !supabaseKey) return null;
  const db = createClient<Database>(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const { data, error } = await db.rpc("category_results", { p_category: categoryId });
    if (error) return null;
    return toBoard((data ?? []) as PublicResultRow[]);
  } catch {
    return null;
  }
});

const anon = () =>
  createClient<Database>(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** The battle on stage for the public live page (SHR-2), or null if it cannot be read. */
export async function getLiveScreen(eventId: string): Promise<ScreenData | null> {
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    return await fetchScreen(anon(), eventId);
  } catch {
    return null;
  }
}

/** The tournament flow of a category (SHR-3), or null if it cannot be read. */
export async function getFlow(category: FlowCategory) {
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    return await fetchFlow(anon(), category);
  } catch {
    return null;
  }
}

/**
 * Who won each category of a finished event (PUB-1): a scored category from its published results,
 * a bracket from its decided final. Categories with nothing to show are left out.
 */
export async function getEventChampions(
  categories: readonly (FlowCategory & { name: string })[],
): Promise<CategoryChampions[]> {
  if (!supabaseUrl || !supabaseKey) return [];
  const found = await Promise.all(
    categories.map(async (c) => {
      const scored = championsFromBoard(c.id, c.name, await getCategoryBoard(c.id));
      return scored ?? championsFromFlow(c.id, c.name, await getFlow(c));
    }),
  );
  return found.filter((c): c is CategoryChampions => c !== null);
}

/** A public profile by handle (PRO-1), or null if there is none or it cannot be read. */
export const getProfile = cache(async (handle: string) => {
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    return await fetchProfile(anon(), handle);
  } catch {
    return null;
  }
});

/** A public crew page by slug (PRO-2), or null if there is none or it cannot be read. */
export const getCrewPage = cache(async (slug: string) => {
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    return await fetchCrewPage(anon(), slug);
  } catch {
    return null;
  }
});

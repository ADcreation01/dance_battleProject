"use client";

// BAT-2, STG-1, AUD-1 on the database: the organizer adds the stage of a category to the run of show,
// seeds a bracket and swaps two dancers before the first battle. Every change goes through a SQL
// function that checks the caller is on the organizer team; the screen only reads with the
// organizer's own login.
import { fail, fromDbError, ok, type ActionResult } from "@/lib/actions/result";
import type { Db } from "@/lib/supabase/client";
import { toShowCategories, type ShowCategory } from "./show-setup-rows";

export async function fetchShowSetup(db: Db, eventId: string): Promise<ShowCategory[]> {
  const categories = await db
    .from("categories")
    .select("id, name, style, format")
    .eq("event_id", eventId)
    .order("position");
  if (categories.error) throw categories.error;
  const ids = (categories.data ?? []).map((c) => c.id);
  if (ids.length === 0) return [];

  const [stages, entries, names] = await Promise.all([
    db.from("stages").select("id, category_id, kind, status, size").in("category_id", ids),
    db
      .from("entries")
      .select("id, category_id, entry_no")
      .in("category_id", ids)
      .eq("status", "approved"),
    db.from("public_entries").select("id, name").in("category_id", ids),
  ]);
  if (stages.error) throw stages.error;
  if (entries.error) throw entries.error;
  if (names.error) throw names.error;

  const stageIds = (stages.data ?? []).map((s) => s.id);
  const battles = stageIds.length
    ? await db
        .from("battles")
        .select("stage_id, slot, entry_a, entry_b, status")
        .in("stage_id", stageIds)
    : { data: [], error: null };
  if (battles.error) throw battles.error;

  return toShowCategories({
    categories: categories.data ?? [],
    stages: stages.data ?? [],
    entries: entries.data ?? [],
    names: new Map((names.data ?? []).map((n) => [n.id ?? "", n.name ?? "Unknown"])),
    battles: battles.data ?? [],
  });
}

/** Puts a solo stage, audition or bracket category on the run of show. Safe to repeat. */
export async function addStage(db: Db, categoryId: string): Promise<ActionResult> {
  const { error } = await db.rpc("ensure_stage", { p_category: categoryId });
  return error ? fromDbError(error) : ok(null);
}

/** Seeds a bracket from these entries, first is seed 1. Standard seeding is done by the database. */
export async function seedBracket(
  db: Db,
  categoryId: string,
  entryIds: string[],
): Promise<ActionResult> {
  const stage = await db.rpc("ensure_stage", { p_category: categoryId });
  if (stage.error) return fromDbError(stage.error);
  if (!stage.data) return fail("We could not set up this bracket. Try again in a moment.");
  const { error } = await db.rpc("seed_bracket", { p_stage: stage.data, p_entries: entryIds });
  return error ? fromDbError(error) : ok(null);
}

/** Swaps two dancers of the first round, before the first battle starts. */
export async function swapEntries(
  db: Db,
  stageId: string,
  entryA: string,
  entryB: string,
): Promise<ActionResult> {
  const { error } = await db.rpc("swap_bracket_entries", {
    p_stage: stageId,
    p_entry_a: entryA,
    p_entry_b: entryB,
  });
  return error ? fromDbError(error) : ok(null);
}

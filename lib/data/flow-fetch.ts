// Reads what the flow page needs: stages, battles and closed rounds are public, and entry names come
// from the public view. Free of "use client" so the server can use it too.
import { formatDayMonth } from "@/lib/format";
import type { Flow } from "@/lib/mock/show";
import type { Db } from "@/lib/supabase/client";
import { toFlow, type FlowBattleRow, type FlowRoundRow, type FlowStageRow } from "./flow-rows";

export type FlowCategory = { id: string; capacity: number; seatsLeft: number; closesAt: string };

export async function fetchFlow(db: Db, category: FlowCategory): Promise<Flow> {
  const stages = await db
    .from("stages")
    .select("id, kind, size, position, status")
    .eq("category_id", category.id);
  if (stages.error) throw stages.error;
  const ids = (stages.data ?? []).map((s) => s.id);

  const battles = ids.length
    ? await db
        .from("battles")
        .select("id, stage_id, slot, entry_a, entry_b, status, winner")
        .in("stage_id", ids)
    : { data: [], error: null };
  if (battles.error) throw battles.error;
  const battleIds = (battles.data ?? []).map((b) => b.id);

  const [rounds, names] = await Promise.all([
    battleIds.length
      ? db.from("battle_rounds").select("battle_id, result").in("battle_id", battleIds)
      : Promise.resolve({ data: [], error: null }),
    db.from("public_entries").select("id, name").eq("category_id", category.id),
  ]);
  if (rounds.error) throw rounds.error;
  if (names.error) throw names.error;

  return toFlow({
    taken: Math.max(0, category.capacity - category.seatsLeft),
    capacity: category.capacity,
    closesAt: category.closesAt,
    closesLabel: formatDayMonth(category.closesAt),
    now: Date.now(),
    stages: (stages.data ?? []) as FlowStageRow[],
    battles: (battles.data ?? []) as FlowBattleRow[],
    rounds: (rounds.data ?? []) as FlowRoundRow[],
    names: new Map((names.data ?? []).map((n) => [n.id ?? "", n.name ?? "Unknown"])),
  });
}

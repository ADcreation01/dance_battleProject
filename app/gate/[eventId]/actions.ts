"use server";

// TIX-2, TIX-3: gate server actions. The SQL functions check the caller is on this event's gate team.
import { checkIn, gateList as list, syncCheckIns, undoCheckIn } from "@/lib/tickets/gate-core";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function checkInAction(input: unknown) {
  return checkIn(await createSupabaseServer(), input);
}
export async function undoCheckInAction(input: unknown) {
  return undoCheckIn(await createSupabaseServer(), input);
}
export async function syncCheckInsAction(input: unknown) {
  return syncCheckIns(await createSupabaseServer(), input);
}
export async function gateListAction(input: unknown) {
  return list(await createSupabaseServer(), input);
}

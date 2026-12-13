"use client";

// The approval queue for one event (PAY-2). With Supabase set up it reads the event's payments
// (row-level security lets only that event's approvers and organizer team see them) and decides
// through the server actions, which re-check the role. Without it, the preview queue.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  approvePaymentAction,
  rejectPaymentAction,
  undoPaymentDecisionAction,
} from "@/app/organizer/events/[eventId]/payments/actions";
import {
  approvePayment as approvePreview,
  rejectPayment as rejectPreview,
  type Decided,
  undoDecision as undoPreview,
  usePayments,
} from "@/lib/mock/payments-store";
import { knownUtrs } from "@/lib/mock/organizer";
import type { KnownUtr, PaymentItem } from "@/lib/payments/review";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import { type PaymentRow, toQueue } from "./payment-rows";

export type QueueView = {
  ready: boolean;
  failed: boolean;
  pending: readonly PaymentItem[];
  decided: readonly Decided[];
  known: readonly KnownUtr[];
  /** Each returns an error message to show, or null when it worked. */
  approve: (id: string) => Promise<string | null>;
  reject: (id: string, reason: string) => Promise<string | null>;
  undo: (id: string) => Promise<string | null>;
};

const POLL_MS = 15_000;

function usePreviewQueue(): QueueView {
  const { pending, decided } = usePayments();
  return {
    ready: true,
    failed: false,
    pending,
    decided,
    known: knownUtrs,
    approve: async (id) => (approvePreview(id), null),
    reject: async (id, reason) => (rejectPreview(id, reason), null),
    undo: async (id) => (undoPreview(id), null),
  };
}

async function load(eventId: string) {
  const db = await getSupabase();
  const { data, error } = await db
    .from("payments")
    .select(
      "id, utr, amount_paise, status, reject_reason, created_at, reviewed_at, proof_path, entries!inner(id, entry_no, user_id, crew_id, category_id, categories!inner(event_id, price_paise))",
    )
    .eq("entries.categories.event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) return null;
  const base = data as unknown as PaymentRow[];
  // Several categories paid together: the entries that follow each payment's entry.
  const leadIds = [...new Set(base.map((r) => r.entries.id))];
  const more = leadIds.length
    ? await db
        .from("entries")
        .select("lead_entry_id, category_id, created_at, categories(price_paise)")
        .in("lead_entry_id", leadIds)
        .neq("status", "cancelled")
        .order("created_at")
    : { data: [], error: null };
  if (more.error) return null;
  const followersOf = new Map<string, { category_id: string; price_paise: number }[]>();
  for (const f of more.data ?? []) {
    if (!f.lead_entry_id) continue;
    followersOf.set(f.lead_entry_id, [
      ...(followersOf.get(f.lead_entry_id) ?? []),
      { category_id: f.category_id, price_paise: f.categories?.price_paise ?? 0 },
    ]);
  }
  const rows: PaymentRow[] = base.map((r) => ({
    ...r,
    followers: followersOf.get(r.entries.id) ?? [],
  }));
  const userIds = [...new Set(rows.flatMap((r) => (r.entries.user_id ? [r.entries.user_id] : [])))];
  const crewIds = [...new Set(rows.flatMap((r) => (r.entries.crew_id ? [r.entries.crew_id] : [])))];
  const [people, crews] = await Promise.all([
    userIds.length ? db.from("profiles").select("id, name").in("id", userIds) : { data: [] },
    crewIds.length ? db.from("crews").select("id, name").in("id", crewIds) : { data: [] },
  ]);
  const toMap = (list: { id: string; name: string }[] | null) =>
    Object.fromEntries((list ?? []).map((x) => [x.id, x.name]));
  return toQueue(rows, { people: toMap(people.data), crews: toMap(crews.data) });
}

function useLiveQueue(eventId: string): QueueView {
  const [state, setState] = useState<{
    ready: boolean;
    failed: boolean;
    queue: ReturnType<typeof toQueue>;
  }>({ ready: false, failed: false, queue: { pending: [], decided: [], known: [] } });
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    const queue = await load(eventId);
    if (!alive.current) return;
    setState((s) =>
      queue ? { ready: true, failed: false, queue } : { ...s, ready: true, failed: true },
    );
  }, [eventId]);

  useEffect(() => {
    alive.current = true;
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, [refresh]);

  const run = useCallback(
    async (call: () => Promise<{ ok: boolean; message?: string }>) => {
      const result = await call();
      await refresh();
      return result.ok ? null : (result.message ?? "Something went wrong. Try again.");
    },
    [refresh],
  );

  return {
    ready: state.ready,
    failed: state.failed,
    ...state.queue,
    approve: (id) => run(() => approvePaymentAction({ paymentId: id })),
    reject: (id, reason) => run(() => rejectPaymentAction({ paymentId: id, reason })),
    undo: (id) => run(() => undoPaymentDecisionAction({ paymentId: id })),
  };
}

export const usePaymentQueue: (eventId: string) => QueueView = hasSupabase
  ? useLiveQueue
  : usePreviewQueue;

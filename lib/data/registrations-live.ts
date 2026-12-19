"use client";

// The dancer's own entries from the database (REG-1, PAY-1). Row-level security returns only this
// person's entries; payments and the ticket come along for the status.
import { useSyncExternalStore } from "react";
import { submitPaymentAction } from "@/app/(app)/dancer/actions";
import { fromDbError } from "@/lib/actions/result";
import type { Registration } from "@/lib/mock/registrations";
import { getSupabase, hasSavedLogin, onAuthChange } from "@/lib/supabase/client";
import { toRegistrations } from "./registration-rows";

type State = { ready: boolean; list: Registration[] };
const initial: State = { ready: false, list: [] };
let state = initial;
let started = false;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

export async function refreshRegistrations() {
  // Not logged in: nothing to load, and the library need not be downloaded.
  if (!hasSavedLogin()) return set({ ready: true, list: [] });
  const db = await getSupabase();
  const { data: auth } = await db.auth.getSession();
  const user = auth.session?.user;
  if (!user) return set({ ready: true, list: [] });

  const [rows, profile] = await Promise.all([
    db
      .from("entries")
      .select(
        "id, entry_no, category_id, lead_entry_id, status, created_at, payments(utr, status, reject_reason, created_at), tickets(id, checked_in_at)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    db.from("profiles").select("name").eq("id", user.id).maybeSingle(),
  ]);
  if (rows.error) return set({ ...state, ready: true });
  const name = profile.data?.name ?? "Dancer";
  set({
    ready: true,
    list: toRegistrations(rows.data, name),
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    onAuthChange(() => setTimeout(() => void refreshRegistrations(), 0));
    void refreshRegistrations();
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useLiveRegistrations() {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
  return current;
}

export type Outcome<T> = { ok: true; data: T } | { ok: false; message: string };

/** REG-1: asks for a seat. The database checks that registration is open and the seat is free. */
export async function registerEntry(
  categoryId: string,
  crewId?: string,
  roster?: string[],
): Promise<Outcome<{ id: string }>> {
  // A crew entry names the crew and the dancers on its roster; a solo entry names neither.
  const { data, error } = await (
    await getSupabase()
  ).rpc(
    "register_entry",
    crewId
      ? { p_category: categoryId, p_crew: crewId, p_roster: roster ?? [] }
      : { p_category: categoryId },
  );
  if (error) return fromDbError(error);
  await refreshRegistrations();
  return { ok: true, data: { id: data } };
}

/**
 * REG-1: asks for a seat in each of several solo categories of one event. One payment and one ticket
 * cover them all; the id returned is the first entry, where the person pays.
 */
export async function registerEntries(categoryIds: string[]): Promise<Outcome<{ id: string }>> {
  const { data, error } = await (
    await getSupabase()
  ).rpc("register_entries", { p_categories: categoryIds });
  if (error) return fromDbError(error);
  await refreshRegistrations();
  return { ok: true, data: { id: data } };
}

/**
 * REG-2: saves what an audience buyer typed (name and city on their profile, phone privately), so
 * the payments queue and the gate show the name they gave.
 */
export async function saveBuyerContact(contact: {
  fullName: string;
  phone: string;
  city: string;
}): Promise<Outcome<null>> {
  const { error } = await (
    await getSupabase()
  ).rpc("save_my_contact", {
    p_name: contact.fullName,
    p_phone: contact.phone,
    p_city: contact.city,
  });
  if (error) return fromDbError(error);
  return { ok: true, data: null };
}

/** PAY-1: uploads the shrunk screenshot to the private bucket, then records the UTR with it. */
export async function sendPayment(
  entryId: string,
  utr: string,
  proof: Blob,
): Promise<Outcome<null>> {
  const db = await getSupabase();
  const path = `${entryId}/proof-${Date.now()}.jpg`;
  const upload = await db.storage
    .from("payment-proofs")
    .upload(path, proof, { contentType: "image/jpeg", upsert: false });
  if (upload.error) {
    return {
      ok: false,
      message: "We could not upload the screenshot. Check your connection and try again.",
    };
  }
  const result = await submitPaymentAction({ entryId, utr, proofPath: path });
  if (!result.ok) return result;
  await refreshRegistrations();
  return { ok: true, data: null };
}

export type PaymentDetails = {
  payee: string;
  upiId: string;
  bank: { accountName: string; accountNumber: string; ifsc: string; bank: string } | null;
  amountPaise: number;
};

/** The organizer's payment details, only for a logged-in person (PAY-1). */
export async function fetchPaymentDetails(categoryId: string): Promise<PaymentDetails | null> {
  const { data, error } = await (
    await getSupabase()
  ).rpc("payment_details", { p_category: categoryId });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  const bank = (d.bank ?? null) as Record<string, unknown> | null;
  // The organizer form has not fixed the key names yet, so accept both spellings.
  const pick = (...keys: string[]) => String(keys.map((k) => bank?.[k]).find(Boolean) ?? "");
  const number = pick("account_number", "accountNumber");
  return {
    payee: String(d.payee ?? ""),
    upiId: String(d.upi_id ?? ""),
    amountPaise: Number(d.amount_paise ?? 0),
    bank: number
      ? {
          accountName: pick("account_name", "accountName") || String(d.payee ?? ""),
          accountNumber: number,
          ifsc: pick("ifsc"),
          bank: pick("bank", "bank_name", "bankName"),
        }
      : null,
  };
}

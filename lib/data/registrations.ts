"use client";

// One import for the dancer screens. With Supabase set up these are the database versions; without
// it, the preview store that keeps sample registrations in this browser.
import { useEffect, useMemo, useState } from "react";
import { hasSupabase } from "@/lib/supabase/env";
import { paymentDetails as previewDetails, type Registration } from "@/lib/mock/registrations";
import {
  createRegistration as createPreview,
  submitPayment as submitPreview,
  useRegistrations as usePreviewRegistrations,
} from "@/lib/mock/registrations-store";
import {
  fetchPaymentDetails,
  registerEntries,
  registerEntry,
  saveBuyerContact,
  sendPayment,
  useLiveRegistrations,
  type Outcome,
  type PaymentDetails,
} from "./registrations-live";

export type RegistrationsView = { ready: boolean; list: Registration[] };

function usePreview(): RegistrationsView {
  return { ready: true, list: usePreviewRegistrations() as Registration[] };
}

export const useRegistrationList: () => RegistrationsView = hasSupabase
  ? useLiveRegistrations
  : usePreview;

/** One entry by id; `ready` says whether the list has loaded, so "not found" is not shown early. */
export function useEntry(id: string) {
  const { ready, list } = useRegistrationList();
  return useMemo(
    () => ({ ready, registration: list.find((r) => r.id === id) ?? null }),
    [ready, list, id],
  );
}

export async function startRegistration(input: {
  categoryId: string;
  /** Several solo categories of one event, paid and ticketed together. */
  categoryIds?: string[];
  displayName: string;
  roster?: string[];
  crewId?: string;
  /** An audience buyer's details; saved before the ticket is reserved (REG-2). */
  buyer?: { fullName: string; phone: string; city: string };
}): Promise<Outcome<{ id: string }>> {
  if (!hasSupabase) return { ok: true, data: { id: createPreview(input).id } };
  if (input.buyer) {
    const saved = await saveBuyerContact(input.buyer);
    if (!saved.ok) return saved;
  }
  if (input.crewId) return registerEntry(input.categoryId, input.crewId, input.roster);
  return registerEntries(input.categoryIds ?? [input.categoryId]);
}

export async function sendProof(
  id: string,
  utr: string,
  proof: Blob | null,
): Promise<Outcome<null>> {
  if (!hasSupabase) {
    submitPreview(id, utr);
    return { ok: true, data: null };
  }
  if (!proof) return { ok: false, message: "Add the payment screenshot first." };
  return sendPayment(id, utr, proof);
}

/**
 * How to pay for a category: undefined while loading, null when the organizer has not set it up or
 * the person is not logged in.
 */
export function usePaymentDetails(categoryId: string | undefined, amountPaise: number) {
  const [loaded, setLoaded] = useState<{ id: string; details: PaymentDetails | null } | null>(null);
  useEffect(() => {
    if (!hasSupabase || !categoryId) return;
    let stale = false;
    void fetchPaymentDetails(categoryId).then((details) => {
      if (!stale) setLoaded({ id: categoryId, details });
    });
    return () => {
      stale = true;
    };
  }, [categoryId]);

  if (!hasSupabase) {
    return { ...previewDetails, bank: previewDetails.bank, amountPaise } as PaymentDetails;
  }
  if (!categoryId || loaded?.id !== categoryId) return undefined;
  return loaded.details;
}

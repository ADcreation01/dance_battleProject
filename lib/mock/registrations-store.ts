"use client";

// Preview only: registrations live in this browser so the whole flow can be walked through.
// Step 4 replaces the inside of this file with Supabase; callers keep using the same hooks.
import { useSyncExternalStore } from "react";
import { type Registration, seedRegistrations } from "./registrations";

const KEY = "bk-preview-registrations";
const listeners = new Set<() => void>();
// Used when storage is blocked, for example in some private browsing modes.
let memory: string | null = null;
let cache: { raw: string; list: Registration[] } | null = null;
const seed = [...seedRegistrations];

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function snapshot(): Registration[] {
  const raw = readRaw();
  if (raw === null) return seed;
  if (cache?.raw === raw) return cache.list;
  try {
    cache = { raw, list: JSON.parse(raw) as Registration[] };
  } catch {
    cache = { raw, list: seed };
  }
  return cache.list;
}

function write(list: Registration[]) {
  const raw = JSON.stringify(list);
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // Kept in memory for this visit.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export const useRegistrations = () => useSyncExternalStore(subscribe, snapshot, () => seed);

export function useRegistration(id: string) {
  const list = useRegistrations();
  return list.find((registration) => registration.id === id) ?? null;
}

function update(id: string, change: (registration: Registration) => Registration) {
  write(
    snapshot().map((registration) =>
      registration.id === id ? change(registration) : registration,
    ),
  );
}

export function createRegistration(input: {
  categoryId: string;
  categoryIds?: string[];
  displayName: string;
  roster?: string[];
}): Registration {
  const list = snapshot();
  const next = Math.max(0, ...list.map((r) => Number(r.id.replace(/\D/g, "")))) + 1;
  const registration: Registration = {
    ...input,
    // A list of one is just the category.
    categoryIds: input.categoryIds && input.categoryIds.length > 1 ? input.categoryIds : undefined,
    id: `bk-${String(next).padStart(4, "0")}`,
    status: "pending_payment",
    createdAt: new Date().toISOString(),
  };
  write([registration, ...list]);
  return registration;
}

/** PAY-1: the screenshot and 12-digit UTR are in; the organizer reviews next. */
export function submitPayment(id: string, utr: string) {
  update(id, (r) => ({
    ...r,
    utr,
    status: "pending_review",
    rejectReason: undefined,
    submittedAt: new Date().toISOString(),
  }));
}

/** Stands in for the organizer's queue (PAY-2) until step 4. Remove before go-live. */
export function previewDecide(id: string, decision: "approve" | "reject") {
  update(id, (r) =>
    decision === "approve"
      ? { ...r, status: "approved", rejectReason: undefined }
      : { ...r, status: "rejected", rejectReason: "Unreadable screenshot. Upload a clearer one." },
  );
}

export function resetRegistrations() {
  write([...seedRegistrations]);
}

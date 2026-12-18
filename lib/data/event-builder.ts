"use client";

// EVT-1, EVT-4: the organizer's event builder on the database. The draft is a real event row with
// status "draft", saved each time the organizer taps Next. Publishing is one more update that the
// database checks (poster, date, venue, a category, an approved organizer with a UPI ID).
import { useEffect, useState } from "react";
import { fail, fromDbError, ok, type ActionResult } from "@/lib/actions/result";
import { refreshSession, useSession } from "@/lib/auth/session";
import { bankFromRow, bankToRow, type BankDraft, type EventDraft } from "@/lib/events/draft";
import { pendingPosterFile, setPendingPoster } from "@/lib/events/draft-store";
import { getSupabase, type Db } from "@/lib/supabase/client";
import {
  audienceRow,
  categoryRow,
  closesAtOf,
  judgeRow,
  draftFromRows,
  eventFields,
  eventSlug,
  holdsSeat,
  toStatus,
  type EventStatus,
} from "./event-builder-rows";

type DbError = { code?: string; message: string };

/** The database's own plain-English refusals (publish checks) pass through; other errors do not. */
function problem(error: DbError): ActionResult<never> {
  if (error.code === "23514" && !/^new row|violates/i.test(error.message)) {
    return fail(error.message);
  }
  return fromDbError(error);
}

export type OrganizerAccount = { id: string; upiId: string; bank: BankDraft };

export async function fetchOrganizerAccount(
  db: Db,
  userId: string,
): Promise<OrganizerAccount | null> {
  const { data, error } = await db
    .from("organizers")
    .select("id, upi_id, bank")
    .eq("owner_id", userId)
    .eq("status", "approved")
    .maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, upiId: data.upi_id ?? "", bank: bankFromRow(data.bank) } : null;
}

async function uploadPoster(db: Db, eventId: string, blob: Blob): Promise<ActionResult> {
  const path = `${eventId}/poster.jpg`;
  const up = await db.storage.from("posters").upload(path, blob, {
    upsert: true,
    contentType: "image/jpeg",
  });
  if (up.error) return fail("We could not upload the poster. Check your connection and try again.");
  const url = db.storage.from("posters").getPublicUrl(path).data.publicUrl;
  const saved = await db
    .from("events")
    .update({ poster_url: `${url}?v=${Date.now()}` })
    .eq("id", eventId);
  return saved.error ? problem(saved.error) : ok(null);
}

/** A picture picked in the wizard is a data URL; this turns it back into a file to upload. */
async function dataUrlBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob();
}

/** Replaces the judge line-up of a draft event, uploading any new photos to the posters bucket. */
async function saveJudges(db: Db, eventId: string, draft: EventDraft): Promise<ActionResult> {
  const cleared = await db.from("event_judges").delete().eq("event_id", eventId);
  if (cleared.error) return problem(cleared.error);
  if (!draft.judges.length) return ok(null);
  const rows = [];
  for (const [i, judge] of draft.judges.entries()) {
    let imageUrl: string | null = judge.photo.startsWith("http") ? judge.photo : null;
    if (judge.photo.startsWith("data:")) {
      const path = `${eventId}/judge-${judge.id}.jpg`;
      const up = await db.storage
        .from("posters")
        .upload(path, await dataUrlBlob(judge.photo), { upsert: true, contentType: "image/jpeg" });
      if (up.error)
        return fail("We could not upload a judge's photo. Check your connection and try again.");
      imageUrl = `${db.storage.from("posters").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    }
    rows.push(judgeRow(judge, eventId, imageUrl, i));
  }
  const inserted = await db.from("event_judges").insert(rows);
  return inserted.error ? problem(inserted.error) : ok(null);
}

/** Creates or updates the draft event and replaces its categories. Returns the event id. */
export async function saveDraft(
  db: Db,
  draft: EventDraft,
  organizerId: string,
): Promise<ActionResult<string>> {
  const fields = eventFields(draft);
  let eventId = draft.eventId;

  if (eventId) {
    // Only a draft is rewritten here. A published event keeps its categories and registrations.
    const current = await db.from("events").select("status").eq("id", eventId).maybeSingle();
    if (current.error) return problem(current.error);
    if (!current.data) eventId = "";
    else if (current.data.status !== "draft") {
      return fail("This event is already published. Open it from My events to change it.");
    }
  }

  if (eventId) {
    const updated = await db.from("events").update(fields).eq("id", eventId);
    if (updated.error) return problem(updated.error);
  } else {
    for (let attempt = 0; ; attempt++) {
      const suffix = attempt === 0 ? "" : `-${Math.random().toString(36).slice(2, 6)}`;
      const slug = eventSlug(fields.title, suffix);
      // No "returning" on the insert: the read policy looks the new row up with a function that
      // cannot see it yet in the same statement. The slug is unique, so it finds the row after.
      const created = await db
        .from("events")
        .insert({ ...fields, organizer_id: organizerId, slug });
      if (!created.error) {
        const found = await db.from("events").select("id").eq("slug", slug).single();
        if (found.error) return problem(found.error);
        eventId = found.data.id;
        break;
      }
      if (created.error.code !== "23505" || attempt >= 4) return problem(created.error);
    }
  }

  const poster = pendingPosterFile();
  if (poster) {
    const posted = await uploadPoster(db, eventId, poster);
    if (!posted.ok) return posted;
    setPendingPoster(null);
  }

  // A draft has no registrations, so its categories can be rewritten whole.
  const cleared = await db.from("categories").delete().eq("event_id", eventId);
  if (cleared.error) return problem(cleared.error);
  const closesAt = closesAtOf(draft);
  const rows = draft.categories.map((c, i) => categoryRow(c, eventId, closesAt, i));
  if (draft.audience.on) {
    rows.push(audienceRow(draft.audience, eventId, closesAt, rows.length));
  }
  if (rows.length) {
    const inserted = await db.from("categories").insert(rows);
    if (inserted.error) return problem(inserted.error);
  }
  const lineup = await saveJudges(db, eventId, draft);
  if (!lineup.ok) return lineup;
  return ok(eventId);
}

/** Invites each judge by email; one already invited is left as it is. */
async function inviteJudges(
  db: Db,
  eventId: string,
  emails: readonly string[],
): Promise<ActionResult> {
  if (!emails.length) return ok(null);
  const { error } = await db.from("event_staff").upsert(
    emails.map((email) => ({
      event_id: eventId,
      invited_email: email.toLowerCase(),
      role: "judge",
    })),
    { onConflict: "event_id,invited_email", ignoreDuplicates: true },
  );
  return error ? problem(error) : ok(null);
}

/** Saves everything, stores the payment details, invites judges and moves the event to published. */
export async function publishDraft(
  db: Db,
  draft: EventDraft,
  organizer: OrganizerAccount,
): Promise<ActionResult<string>> {
  const saved = await saveDraft(db, draft, organizer.id);
  if (!saved.ok) return saved;
  const eventId = saved.data;

  // The payment details belong to the organizer, so every event of theirs uses the latest ones.
  const upi = draft.upiId.trim();
  const bank = bankToRow(draft.bank);
  if (
    upi !== organizer.upiId ||
    JSON.stringify(bank) !== JSON.stringify(bankToRow(organizer.bank))
  ) {
    const set = await db
      .from("organizers")
      .update({ upi_id: upi || null, bank })
      .eq("id", organizer.id);
    if (set.error) return problem(set.error);
  }
  const judges = await inviteJudges(db, eventId, draft.judgeEmails);
  if (!judges.ok) return judges;
  const published = await db.from("events").update({ status: "published" }).eq("id", eventId);
  if (published.error) return problem(published.error);
  await refreshSession();
  return ok(eventId);
}

/** A draft event opened again from the events list. Null when it is not a draft of this organizer. */
export async function fetchDraft(
  db: Db,
  eventId: string,
  upiId: string,
  bank: BankDraft,
): Promise<EventDraft | null> {
  const event = await db
    .from("events")
    .select(
      "id, title, poster_url, venue, venue_lat, venue_lng, city, about, starts_at, ends_at, tickets_open_at, tickets_close_at, status",
    )
    .eq("id", eventId)
    .maybeSingle();
  if (event.error) throw event.error;
  if (!event.data || event.data.status !== "draft") return null;
  const [categories, staff, judges] = await Promise.all([
    db
      .from("categories")
      .select(
        "id, name, style, format, entry_size, price_paise, capacity, age_min, age_max, closes_at, judging",
      )
      .eq("event_id", eventId)
      .order("position"),
    db.from("event_staff").select("invited_email").eq("event_id", eventId).eq("role", "judge"),
    db
      .from("event_judges")
      .select("id, name, role_title, achievement, about, image_url, socials")
      .eq("event_id", eventId)
      .order("position"),
  ]);
  if (judges.error) throw judges.error;
  if (categories.error) throw categories.error;
  if (staff.error) throw staff.error;
  const emails = (staff.data ?? []).flatMap((s) => (s.invited_email ? [s.invited_email] : []));
  return draftFromRows(event.data, categories.data ?? [], emails, upiId, bank, judges.data ?? []);
}

const codeRequests = new Map<string, Promise<string | null>>();

/**
 * The 6-digit code judges join with. Made the first time it is asked for. Asking twice at once
 * (React runs effects twice in development) shares one request, so two codes are never made.
 */
export function ensureEventCode(db: Db, eventId: string): Promise<string | null> {
  const running = codeRequests.get(eventId);
  if (running) return running;
  const request = (async () => {
    const found = await db
      .from("event_codes")
      .select("join_code")
      .eq("event_id", eventId)
      .maybeSingle();
    if (found.error) throw found.error;
    if (found.data) return found.data.join_code;
    const made = await db.rpc("set_event_code", { p_event: eventId });
    if (made.error) throw made.error;
    return made.data;
  })().finally(() => codeRequests.delete(eventId));
  codeRequests.set(eventId, request);
  return request;
}

// ---- The events list (SHR-1) ------------------------------------------------------------------

export type MyEvent = {
  id: string;
  title: string;
  startsAt: string | null;
  city: string;
  status: EventStatus;
  categories: number;
  registered: number;
};

export async function fetchMyEvents(db: Db, organizerId: string): Promise<MyEvent[]> {
  const events = await db
    .from("events")
    .select("id, title, starts_at, city, status, created_at, categories(id)")
    .eq("organizer_id", organizerId)
    .order("created_at", { ascending: false });
  if (events.error) throw events.error;
  const categoryIds = (events.data ?? []).flatMap((e) => e.categories.map((c) => c.id));
  const entries = categoryIds.length
    ? await db.from("entries").select("category_id, status").in("category_id", categoryIds)
    : { data: [], error: null };
  if (entries.error) throw entries.error;
  const seats = new Map<string, number>();
  for (const row of entries.data ?? []) {
    if (holdsSeat(row.status)) seats.set(row.category_id, (seats.get(row.category_id) ?? 0) + 1);
  }
  return (events.data ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    startsAt: e.starts_at,
    city: e.city ?? "",
    status: toStatus(e.status),
    categories: e.categories.length,
    registered: e.categories.reduce((n, c) => n + (seats.get(c.id) ?? 0), 0),
  }));
}

type Load<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

/** Runs a read once the person is known, and again when `reload` is called. */
export function useOrganizerRead<T>(read: (db: Db, userId: string) => Promise<T>, key = "") {
  const { session } = useSession();
  const userId = session?.userId;
  const [state, setState] = useState<Load<T>>({ status: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void (async () => {
      try {
        const db = await getSupabase();
        const data = await read(db, userId);
        if (live) setState({ status: "ready", data });
      } catch {
        if (live) setState({ status: "error" });
      }
    })();
    return () => {
      live = false;
    };
    // `read` is a fresh function each render; `key` says when the question changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, key, tick]);
  return { state, reload: () => setTick((n) => n + 1) };
}

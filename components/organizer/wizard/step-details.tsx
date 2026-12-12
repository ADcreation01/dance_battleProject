"use client";

import { ImageUp, MapPin } from "lucide-react";
import { useState } from "react";
import { Field, TextAreaField } from "@/components/ui/field";
import { VenuePicker } from "./venue-picker";
import { compressImage } from "@/lib/image/compress";
import { setPendingPoster, updateDraft } from "@/lib/events/draft-store";
import type { EventDraft } from "@/lib/events/draft";
import type { Errors } from "@/lib/validation/event";

/** EVT-1 step 1: name, date, venue (searched, with its pin on the map) and the poster. */
export function StepDetails({ draft, errors }: { draft: EventDraft; errors: Errors }) {
  const [posterError, setPosterError] = useState("");
  const set = (patch: Partial<EventDraft>) => updateDraft((d) => ({ ...d, ...patch }));

  async function pickPoster(file: File | undefined) {
    if (!file) return;
    setPosterError("");
    if (!file.type.startsWith("image/")) {
      setPosterError("Choose an image (JPG or PNG).");
      return;
    }
    try {
      const blob = await compressImage(file, 400 * 1024);
      setPendingPoster(blob);
      set({ poster: `${file.name} · ${Math.max(1, Math.round(blob.size / 1024))} KB` });
    } catch {
      setPosterError("We could not read this image. Try another one.");
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <Field
        label="Event name"
        value={draft.title}
        error={errors.title}
        maxLength={80}
        onChange={(e) => set({ title: e.target.value })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Date"
          type="date"
          value={draft.date}
          error={errors.date}
          onChange={(e) => set({ date: e.target.value })}
        />
        <Field
          label="Start time"
          type="time"
          value={draft.time}
          error={errors.time}
          onChange={(e) => set({ time: e.target.value })}
        />
      </div>
      <VenuePicker draft={draft} error={errors.venuePin} set={set} />
      <Field
        label="Venue name (shown to everyone)"
        icon={<MapPin aria-hidden className="size-4.5 shrink-0" />}
        value={draft.venue}
        error={errors.venue}
        onChange={(e) => set({ venue: e.target.value })}
      />
      <Field
        label="City"
        value={draft.city}
        error={errors.city}
        onChange={(e) => set({ city: e.target.value })}
      />
      <TextAreaField
        label="About (optional)"
        value={draft.about}
        error={errors.about}
        maxLength={600}
        placeholder="What dancers and visitors should know"
        onChange={(e) => set({ about: e.target.value })}
      />
      <div>
        <p className="text-muted mb-1.5 text-xs font-medium">Poster (needed to publish)</p>
        <input
          id="poster"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => void pickPoster(e.target.files?.[0])}
        />
        <label
          htmlFor="poster"
          className="rounded-control bg-surface focus-within:border-primary flex min-h-14 cursor-pointer items-center gap-3 border-[1.5px] border-dashed px-3.5 text-[13px]"
        >
          <ImageUp aria-hidden className="text-accent size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">
            {draft.poster ? draft.poster : "Choose a poster image"}
          </span>
          <span className="text-accent font-semibold">{draft.poster ? "Change" : "Upload"}</span>
        </label>
        {posterError && (
          <p role="alert" className="text-danger mt-1.5 text-xs">
            {posterError}
          </p>
        )}
        <p className="text-muted mt-1.5 text-xs">
          Shrunk on your phone to under 400 KB before it uploads.
        </p>
      </div>
    </div>
  );
}

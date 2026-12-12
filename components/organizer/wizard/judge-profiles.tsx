"use client";

import { ImageUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, TextAreaField } from "@/components/ui/field";
import { UndoBar } from "@/components/ui/undo-bar";
import { updateDraft } from "@/lib/events/draft-store";
import type { EventDraft } from "@/lib/events/draft";
import {
  JUDGE_LIMITS,
  newJudge,
  SOCIAL_KINDS,
  socialLabels,
  type JudgeDraft,
  type SocialKind,
} from "@/lib/events/judge-profile";
import { compressImage } from "@/lib/image/compress";
import { judgeFieldErrors, type Errors } from "@/lib/validation/event";

const placeholders: Record<SocialKind, string> = {
  instagram: "@name",
  youtube: "@channel",
  facebook: "page or name",
  x: "@name",
  website: "example.com",
};

/** A small square picture, kept in the draft as a data URL until the event is saved. */
async function smallPhoto(file: File): Promise<string> {
  const blob = await compressImage(file, 40 * 1024, 320);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** EVT-1 step 4: who the judges are. Everything here is shown on the event page. */
export function JudgeProfiles({ draft, errors: all }: { draft: EventDraft; errors: Errors }) {
  const [removed, setRemoved] = useState<{ judge: JudgeDraft; index: number } | null>(null);
  const [photoError, setPhotoError] = useState<Record<string, string>>({});

  const patch = (id: string, change: Partial<JudgeDraft>) =>
    updateDraft((d) => ({
      ...d,
      judges: d.judges.map((j) => (j.id === id ? { ...j, ...change } : j)),
    }));
  const setSocial = (j: JudgeDraft, kind: SocialKind, value: string) =>
    patch(j.id, { socials: { ...j.socials, [kind]: value } });

  function add() {
    updateDraft((d) => ({ ...d, judges: [...d.judges, newJudge(crypto.randomUUID())] }));
  }
  function remove(judge: JudgeDraft) {
    const index = draft.judges.findIndex((j) => j.id === judge.id);
    updateDraft((d) => ({ ...d, judges: d.judges.filter((j) => j.id !== judge.id) }));
    setRemoved({ judge, index });
  }
  function undo() {
    if (!removed) return;
    updateDraft((d) => {
      const next = [...d.judges];
      next.splice(removed.index, 0, removed.judge);
      return { ...d, judges: next };
    });
    setRemoved(null);
  }
  async function pickPhoto(j: JudgeDraft, file: File | undefined) {
    if (!file) return;
    setPhotoError((e) => ({ ...e, [j.id]: "" }));
    if (!file.type.startsWith("image/")) {
      setPhotoError((e) => ({ ...e, [j.id]: "Choose an image (JPG or PNG)." }));
      return;
    }
    try {
      patch(j.id, { photo: await smallPhoto(file) });
    } catch {
      setPhotoError((e) => ({ ...e, [j.id]: "We could not read this image. Try another one." }));
    }
  }

  return (
    <section aria-label="Judges on the event page" className="flex flex-col gap-3.5">
      <div>
        <h3 className="display-name text-lg">Judges on the event page</h3>
        <p className="text-muted text-[13px]">
          Dancers see these details before they register: photo, role, achievement, a short
          introduction and social links. All of it is optional except the name and role.
        </p>
      </div>

      {draft.judges.map((j, n) => {
        const errors = judgeFieldErrors(all, j.id);
        return (
          <fieldset
            key={j.id}
            className="rounded-card bg-surface flex min-w-0 flex-col gap-3 border p-3.5"
          >
            <legend className="sr-only">{j.name.trim() || `Judge ${n + 1}`}</legend>
            <div className="flex items-center gap-3">
              <Avatar name={j.name.trim() || "?"} size="lg" ring="gold" src={j.photo || null} />
              <div className="min-w-0 flex-1">
                <label className="rounded-control bg-surface-raised inline-flex min-h-11 cursor-pointer items-center gap-2 border px-3.5 text-[13px] font-semibold">
                  <ImageUp aria-hidden className="size-4" />
                  {j.photo ? "Change photo" : "Add photo"}
                  <input
                    type="file"
                    accept="image/*"
                    aria-label={`Photo of ${j.name.trim() || `judge ${n + 1}`}`}
                    className="sr-only"
                    onChange={(e) => {
                      void pickPhoto(j, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {photoError[j.id] && (
                  <p role="alert" className="text-danger mt-1 text-xs">
                    {photoError[j.id]}
                  </p>
                )}
              </div>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Remove ${j.name.trim() || `judge ${n + 1}`}`}
                onClick={() => remove(j)}
              >
                <Trash2 aria-hidden className="size-4.5" />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Name"
                value={j.name}
                maxLength={JUDGE_LIMITS.name}
                error={errors.name}
                onChange={(e) => patch(j.id, { name: e.target.value })}
              />
              <Field
                label="Role"
                value={j.role}
                maxLength={JUDGE_LIMITS.role}
                placeholder="Head judge"
                error={errors.role}
                onChange={(e) => patch(j.id, { role: e.target.value })}
              />
            </div>
            <Field
              label="Achievement"
              value={j.achievement}
              maxLength={JUDGE_LIMITS.achievement}
              placeholder="For example: National champion 2024"
              error={errors.achievement}
              onChange={(e) => patch(j.id, { achievement: e.target.value })}
            />
            <TextAreaField
              label="About the judge"
              value={j.about}
              maxLength={JUDGE_LIMITS.about}
              placeholder="A few lines on their style and experience"
              error={errors.about}
              onChange={(e) => patch(j.id, { about: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              {SOCIAL_KINDS.map((kind) => (
                <Field
                  key={kind}
                  label={socialLabels[kind]}
                  value={j.socials[kind]}
                  placeholder={placeholders[kind]}
                  autoCapitalize="none"
                  autoCorrect="off"
                  error={errors[kind]}
                  onChange={(e) => setSocial(j, kind, e.target.value)}
                />
              ))}
            </div>
          </fieldset>
        );
      })}

      <Button
        variant="secondary"
        block
        onClick={add}
        disabled={draft.judges.length >= JUDGE_LIMITS.count}
      >
        <Plus aria-hidden className="size-5" />
        Add a judge
      </Button>

      {removed && (
        <UndoBar
          key={removed.judge.id}
          placement="bottom"
          message={`Removed ${removed.judge.name.trim() || "judge"}`}
          onUndo={undo}
          onDone={() => setRemoved(null)}
        />
      )}
    </section>
  );
}

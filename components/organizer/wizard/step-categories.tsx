"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { AudiencePanel } from "./audience-panel";
import { Sheet } from "@/components/ui/sheet";
import { UndoBar } from "@/components/ui/undo-bar";
import { newCategory, type CategoryDraft, type EventDraft } from "@/lib/events/draft";
import { updateDraft } from "@/lib/events/draft-store";
import { formatOrder, templates } from "@/lib/events/templates";
import { formatLabels, type Format } from "@/lib/mock/data";
import type { Errors } from "@/lib/validation/event";

const num = (value: string) => (value === "" ? NaN : Number(value.replace(/\D/g, "")));
const show = (n: number) => (Number.isFinite(n) && n !== 0 ? String(n) : "");

/** EVT-1 step 2 and EVT-3: categories with price, seats, age limits and a close date. */
export function StepCategories({ draft, errors }: { draft: EventDraft; errors: Errors }) {
  const [picker, setPicker] = useState(false);
  const [removed, setRemoved] = useState<{ category: CategoryDraft; index: number } | null>(null);

  const patch = (id: string, change: Partial<CategoryDraft>) =>
    updateDraft((d) => ({
      ...d,
      categories: d.categories.map((c) => (c.id === id ? { ...c, ...change } : c)),
    }));

  function add(format: Format) {
    updateDraft((d) => ({
      ...d,
      categories: [...d.categories, newCategory(format, crypto.randomUUID())],
    }));
    setPicker(false);
  }

  function remove(category: CategoryDraft) {
    const index = draft.categories.findIndex((c) => c.id === category.id);
    updateDraft((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== category.id) }));
    setRemoved({ category, index });
  }

  function undo() {
    if (!removed) return;
    updateDraft((d) => {
      const next = [...d.categories];
      next.splice(removed.index, 0, removed.category);
      return { ...d, categories: next };
    });
    setRemoved(null);
  }

  return (
    <div className="flex flex-col gap-3.5">
      <p className="text-muted text-[13px]">
        Each category has its own price, seats and close date. Registration closes at the close date
        or when the seats are gone. There is no waitlist.
      </p>

      {errors.categories && (
        <p role="alert" className="text-danger text-xs">
          {errors.categories}
        </p>
      )}

      {draft.categories.map((c) => (
        <fieldset
          key={c.id}
          className="rounded-card bg-surface flex min-w-0 flex-col gap-3 border p-3.5"
        >
          <legend className="sr-only">{c.name}</legend>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Field
                label="Category name"
                value={c.name}
                error={errors[`${c.id}.name`]}
                onChange={(e) => patch(c.id, { name: e.target.value })}
              />
            </div>
            <button
              type="button"
              aria-label={`Remove ${c.name}`}
              onClick={() => remove(c)}
              className="text-danger mt-6 grid size-13 shrink-0 place-items-center"
            >
              <Trash2 aria-hidden className="size-5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Price (₹)"
              inputMode="numeric"
              value={c.priceRupees === 0 ? "0" : show(c.priceRupees)}
              error={errors[`${c.id}.priceRupees`]}
              onChange={(e) => patch(c.id, { priceRupees: num(e.target.value) })}
            />
            <Field
              label="Seats"
              inputMode="numeric"
              value={show(c.capacity)}
              error={errors[`${c.id}.capacity`]}
              onChange={(e) => patch(c.id, { capacity: num(e.target.value) })}
            />
            <Field
              label="Lowest age (optional)"
              inputMode="numeric"
              value={c.ageMin === null ? "" : String(c.ageMin)}
              onChange={(e) =>
                patch(c.id, { ageMin: e.target.value === "" ? null : num(e.target.value) })
              }
            />
            <Field
              label="Top age (optional)"
              inputMode="numeric"
              value={c.ageMax === null ? "" : String(c.ageMax)}
              error={errors[`${c.id}.ageMax`]}
              onChange={(e) =>
                patch(c.id, { ageMax: e.target.value === "" ? null : num(e.target.value) })
              }
            />
          </div>
          <Field
            label="Registration closes on"
            type="date"
            value={c.closesOn}
            error={errors[`${c.id}.closesOn`]}
            onChange={(e) => patch(c.id, { closesOn: e.target.value })}
          />
          <p className="text-muted text-xs">
            {formatLabels[c.format]} · {templates[c.format].about}
          </p>
        </fieldset>
      ))}

      <Button variant="secondary" block onClick={() => setPicker(true)}>
        <Plus aria-hidden className="size-5" />
        Add a category
      </Button>

      <AudiencePanel draft={draft} error={errors.audience} />

      <Sheet open={picker} onClose={() => setPicker(false)} title="Pick a format">
        <p className="text-muted mb-3 text-xs">
          The format fills in rounds, judges and criteria. You can change them next.
        </p>
        <div className="flex flex-wrap gap-2">
          {formatOrder.map((format) => (
            <Chip key={format} onClick={() => add(format)}>
              {formatLabels[format]}
            </Chip>
          ))}
        </div>
      </Sheet>

      {removed && (
        <UndoBar
          key={removed.category.id}
          placement="bottom"
          message={`Removed ${removed.category.name}`}
          onUndo={undo}
          onDone={() => setRemoved(null)}
        />
      )}
    </div>
  );
}

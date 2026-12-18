"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { AudiencePanel } from "./audience-panel";
import { Sheet } from "@/components/ui/sheet";
import { UndoBar } from "@/components/ui/undo-bar";
import {
  customCategory,
  newCategory,
  type CategoryDraft,
  type EventDraft,
} from "@/lib/events/draft";
import { updateDraft } from "@/lib/events/draft-store";
import { cleanStyle, groupByStyle, hasStyle, styleIssue, stylePresets } from "@/lib/events/styles";
import { formatOrder, templates } from "@/lib/events/templates";
import { formatLabels, type Format } from "@/lib/mock/data";
import type { Errors } from "@/lib/validation/event";

const num = (value: string) => (value === "" ? NaN : Number(value.replace(/\D/g, "")));
const show = (n: number) => (Number.isFinite(n) && n !== 0 ? String(n) : "");

/**
 * EVT-1 step 2, EVT-2 and EVT-3: dance styles first, then the categories under each style, with
 * price, seats, age limits and a close date. A category is a preset format or a custom one that
 * runs like a base format.
 */
export function StepCategories({ draft, errors }: { draft: EventDraft; errors: Errors }) {
  // Styles added here that have no category yet. They live only while this step is open.
  const [extraStyles, setExtraStyles] = useState<string[]>([]);
  const [stylePicker, setStylePicker] = useState(false);
  const [customStyle, setCustomStyle] = useState("");
  const [styleError, setStyleError] = useState("");
  /** The style a category is being added to. Null when the sheet is closed. */
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ category: CategoryDraft; index: number } | null>(null);

  const groups = groupByStyle(draft.categories, extraStyles);
  const styleNames = groups.map((g) => g.style).filter(Boolean);

  const patch = (id: string, change: Partial<CategoryDraft>) =>
    updateDraft((d) => ({
      ...d,
      categories: d.categories.map((c) => (c.id === id ? { ...c, ...change } : c)),
    }));

  function addStyle(raw: string) {
    const issue = styleIssue(raw);
    if (issue) {
      setStyleError(issue);
      return;
    }
    const style = cleanStyle(raw);
    if (hasStyle(styleNames, style)) {
      setStyleError(`${style} is already on this event.`);
      return;
    }
    setExtraStyles((list) => [...list, style]);
    setStylePicker(false);
    setCustomStyle("");
    setStyleError("");
    setAddingTo(style);
  }

  function addCategory(category: CategoryDraft) {
    updateDraft((d) => ({ ...d, categories: [...d.categories, category] }));
    setAddingTo(null);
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
        Add the dance styles at your event, then the categories for each style. Each category has
        its own price and seats. Tickets are on sale for the time you set in the first step, or
        until the seats are gone. There is no waitlist.
      </p>

      {errors.categories && (
        <p role="alert" className="text-danger text-xs">
          {errors.categories}
        </p>
      )}

      {groups.map((group) => (
        <section
          key={group.style || "no-style"}
          aria-label={group.style || "Categories with no style"}
          className="flex flex-col gap-2.5"
        >
          <div className="flex items-center gap-2">
            <h2 className="display-title min-w-0 flex-1 truncate text-2xl">
              {group.style || "Needs a style"}
            </h2>
            {group.categories.length === 0 && (
              <button
                type="button"
                aria-label={`Remove ${group.style}`}
                onClick={() =>
                  setExtraStyles((list) =>
                    list.filter((s) => s.toLowerCase() !== group.style.toLowerCase()),
                  )
                }
                className="text-danger grid size-11 shrink-0 place-items-center"
              >
                <Trash2 aria-hidden className="size-5" />
              </button>
            )}
          </div>

          {group.categories.length === 0 && (
            <p className="text-muted text-xs">No categories yet. Add the first one.</p>
          )}

          {group.categories.map((c) => (
            <CategoryCard
              key={c.id}
              category={c}
              errors={errors}
              askStyle={!group.style}
              onChange={(change) => patch(c.id, change)}
              onRemove={() => remove(c)}
            />
          ))}

          {group.style && (
            <Button variant="secondary" size="sm" onClick={() => setAddingTo(group.style)}>
              <Plus aria-hidden className="size-4" />
              Add a {group.style} category
            </Button>
          )}
        </section>
      ))}

      {groups.length === 0 && (
        <p className="text-muted rounded-card bg-surface border p-3.5 text-[13px]">
          Start with a dance style, such as Breaking or Hip-hop, or type your own. Then add its
          categories: 1v1, 2v2, crew and more.
        </p>
      )}

      <Button block onClick={() => setStylePicker(true)}>
        <Plus aria-hidden className="size-5" />
        Add a dance style
      </Button>

      <AudiencePanel draft={draft} error={errors.audience} />

      <Sheet
        open={stylePicker}
        onClose={() => {
          setStylePicker(false);
          setStyleError("");
        }}
        title="Pick a dance style"
      >
        <div className="flex flex-wrap gap-2">
          {stylePresets
            .filter((s) => !hasStyle(styleNames, s))
            .map((s) => (
              <Chip key={s} onClick={() => addStyle(s)}>
                {s}
              </Chip>
            ))}
        </div>
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            addStyle(customStyle);
          }}
        >
          <Field
            label="Or type your own style"
            value={customStyle}
            error={styleError}
            maxLength={40}
            onChange={(e) => {
              setCustomStyle(e.target.value);
              setStyleError("");
            }}
          />
          <Button type="submit" block disabled={customStyle.trim().length < 2}>
            Add this style
          </Button>
        </form>
      </Sheet>

      <CategorySheet style={addingTo} onClose={() => setAddingTo(null)} onAdd={addCategory} />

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

function CategoryCard({
  category: c,
  errors,
  askStyle,
  onChange,
  onRemove,
}: {
  category: CategoryDraft;
  errors: Errors;
  /** Older categories have no style: ask for one on the card. */
  askStyle: boolean;
  onChange: (change: Partial<CategoryDraft>) => void;
  onRemove: () => void;
}) {
  return (
    <fieldset className="rounded-card bg-surface flex min-w-0 flex-col gap-3 border p-3.5">
      <legend className="sr-only">{c.name}</legend>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Field
            label="Category name"
            value={c.name}
            error={errors[`${c.id}.name`]}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </div>
        <button
          type="button"
          aria-label={`Remove ${c.name}`}
          onClick={onRemove}
          className="text-danger mt-6 grid size-13 shrink-0 place-items-center"
        >
          <Trash2 aria-hidden className="size-5" />
        </button>
      </div>
      {askStyle && (
        <Field
          label="Dance style"
          value={c.style}
          error={errors[`${c.id}.style`]}
          maxLength={40}
          onChange={(e) => onChange({ style: e.target.value })}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Price (₹)"
          inputMode="numeric"
          value={c.priceRupees === 0 ? "0" : show(c.priceRupees)}
          error={errors[`${c.id}.priceRupees`]}
          onChange={(e) => onChange({ priceRupees: num(e.target.value) })}
        />
        <Field
          label="Seats"
          inputMode="numeric"
          value={show(c.capacity)}
          error={errors[`${c.id}.capacity`]}
          onChange={(e) => onChange({ capacity: num(e.target.value) })}
        />
        <Field
          label="Lowest age (optional)"
          inputMode="numeric"
          value={c.ageMin === null ? "" : String(c.ageMin)}
          onChange={(e) => onChange({ ageMin: e.target.value === "" ? null : num(e.target.value) })}
        />
        <Field
          label="Top age (optional)"
          inputMode="numeric"
          value={c.ageMax === null ? "" : String(c.ageMax)}
          error={errors[`${c.id}.ageMax`]}
          onChange={(e) => onChange({ ageMax: e.target.value === "" ? null : num(e.target.value) })}
        />
      </div>
      <p className="text-muted text-xs">
        {formatLabels[c.format]} · {templates[c.format].about}
      </p>
    </fieldset>
  );
}

/** Pick a preset format for a style, or build a custom category on a base format. */
function CategorySheet({
  style,
  onClose,
  onAdd,
}: {
  style: string | null;
  onClose: () => void;
  onAdd: (category: CategoryDraft) => void;
}) {
  const [custom, setCustom] = useState(false);
  const [name, setName] = useState("");
  const [base, setBase] = useState<Format>("1v1");
  const [size, setSize] = useState("1");

  function close() {
    setCustom(false);
    setName("");
    setBase("1v1");
    setSize("1");
    onClose();
  }

  function pickBase(format: Format) {
    setBase(format);
    setSize(String(templates[format].entrySize));
  }

  const sizeNumber = Number(size);
  const sizeOk = Number.isInteger(sizeNumber) && sizeNumber >= 1 && sizeNumber <= 30;
  const nameOk = name.trim().length >= 2;

  return (
    <Sheet
      open={style !== null}
      onClose={close}
      title={style ? `Add to ${style}` : "Add a category"}
    >
      {style !== null && !custom && (
        <>
          <p className="text-muted mb-3 text-xs">
            The format fills in rounds, judges and criteria. You can change them next.
          </p>
          <div className="flex flex-wrap gap-2">
            {formatOrder.map((format) => (
              <Chip
                key={format}
                onClick={() => {
                  onAdd(newCategory(format, crypto.randomUUID(), style));
                  close();
                }}
              >
                {formatLabels[format]}
              </Chip>
            ))}
            <Chip onClick={() => setCustom(true)}>Custom</Chip>
          </div>
        </>
      )}
      {style !== null && custom && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nameOk || !sizeOk) return;
            onAdd(
              customCategory(
                { name, style, format: base, entrySize: sizeNumber },
                crypto.randomUUID(),
              ),
            );
            close();
          }}
        >
          <Field
            label="Category name"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
          <div>
            <p className="mb-2 text-[13px] font-semibold">It runs like</p>
            <div role="group" aria-label="Base format" className="flex flex-wrap gap-2">
              {formatOrder.map((format) => (
                <Chip key={format} selected={format === base} onClick={() => pickBase(format)}>
                  {formatLabels[format]}
                </Chip>
              ))}
            </div>
            <p className="text-muted mt-2 text-xs">{templates[base].about}</p>
          </div>
          <Field
            label="Dancers in one entry"
            inputMode="numeric"
            value={size}
            error={sizeOk ? undefined : "Enter a number from 1 to 30."}
            onChange={(e) => setSize(e.target.value.replace(/\D/g, ""))}
          />
          <Button type="submit" block disabled={!nameOk || !sizeOk}>
            Add category
          </Button>
          <Button variant="secondary" block onClick={() => setCustom(false)}>
            Back to formats
          </Button>
        </form>
      )}
    </Sheet>
  );
}

"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { changeFormat, type CategoryDraft, type EventDraft } from "@/lib/events/draft";
import { updateDraft } from "@/lib/events/draft-store";
import {
  explainJudging,
  JUDGING_NOTE_MAX,
  PRIZE_MAX,
  PRIZE_PLACES,
} from "@/lib/events/judging-text";
import { formatOrder, methodLabels, templates, type JudgingMethod } from "@/lib/events/templates";
import { formatLabels, type Format } from "@/lib/mock/data";
import type { Errors } from "@/lib/validation/event";

const num = (value: string) => (value === "" ? NaN : Number(value.replace(/\D/g, "")));

function Criteria({
  category,
  onChange,
}: {
  category: CategoryDraft;
  onChange: (criteria: string[]) => void;
}) {
  const [text, setText] = useState("");
  return (
    <div>
      <p className="text-muted mb-1.5 text-xs font-medium">Scoring criteria (each out of 10)</p>
      <ul className="mb-2 flex flex-wrap gap-2">
        {category.criteria.map((name) => (
          <li
            key={name}
            className="bg-surface-raised flex min-h-11 items-center gap-1 rounded-full border pl-3.5 text-[13px]"
          >
            {name}
            <button
              type="button"
              aria-label={`Remove ${name}`}
              onClick={() => onChange(category.criteria.filter((c) => c !== name))}
              className="grid size-11 place-items-center"
            >
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input
          aria-label="New criterion"
          value={text}
          maxLength={30}
          placeholder="Add a criterion"
          onChange={(e) => setText(e.target.value)}
          className="rounded-control bg-surface focus:border-primary h-12 min-w-0 flex-1 border-[1.5px] px-3.5 text-base outline-none"
        />
        <Button
          variant="secondary"
          size="sm"
          className="h-12"
          disabled={!text.trim() || category.criteria.includes(text.trim())}
          onClick={() => {
            onChange([...category.criteria, text.trim()]);
            setText("");
          }}
        >
          <Plus aria-hidden className="size-4" />
          Add
        </Button>
      </div>
    </div>
  );
}

/** EVT-2 step 3: the format fills the template; every field stays editable. */
export function StepFormat({ draft, errors }: { draft: EventDraft; errors: Errors }) {
  const patch = (id: string, change: Partial<CategoryDraft>) =>
    updateDraft((d) => ({
      ...d,
      categories: d.categories.map((c) => (c.id === id ? { ...c, ...change } : c)),
    }));

  if (draft.categories.length === 0) {
    return <p className="text-muted text-[13px]">Add a category in the last step first.</p>;
  }

  return (
    <div className="flex flex-col gap-3.5">
      <p className="text-muted text-[13px]">
        Changing a format re-fills the fields below. Your name, price and limits stay.
      </p>
      {draft.categories.map((c) => (
        <fieldset
          key={c.id}
          className="rounded-card bg-surface flex min-w-0 flex-col gap-3 border p-3.5"
        >
          <legend className="display-name px-1 text-lg">{c.name}</legend>
          <SelectField
            label="Format"
            value={c.format}
            onChange={(e) =>
              updateDraft((d) => ({
                ...d,
                categories: d.categories.map((x) =>
                  x.id === c.id ? changeFormat(x, e.target.value as Format) : x,
                ),
              }))
            }
          >
            {formatOrder.map((f) => (
              <option key={f} value={f}>
                {formatLabels[f]}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-3 gap-3">
            <Field
              label="Dancers"
              inputMode="numeric"
              value={String(c.entrySize)}
              error={errors[`${c.id}.entrySize`]}
              onChange={(e) => patch(c.id, { entrySize: num(e.target.value) })}
            />
            <Field
              label="Rounds"
              inputMode="numeric"
              value={String(c.rounds)}
              error={errors[`${c.id}.rounds`]}
              onChange={(e) => patch(c.id, { rounds: num(e.target.value) })}
            />
            <Field
              label="Judges"
              inputMode="numeric"
              value={String(c.judges)}
              error={errors[`${c.id}.judges`]}
              onChange={(e) => patch(c.id, { judges: num(e.target.value) })}
            />
          </div>
          <SelectField
            label="How it is judged"
            value={c.method}
            onChange={(e) => patch(c.id, { method: e.target.value as JudgingMethod })}
          >
            {(Object.keys(methodLabels) as JudgingMethod[]).map((m) => (
              <option key={m} value={m}>
                {methodLabels[m]}
              </option>
            ))}
          </SelectField>
          {c.method === "score" && (
            <Criteria category={c} onChange={(criteria) => patch(c.id, { criteria })} />
          )}
          <div className="bg-surface-raised rounded-control border p-3">
            <p className="mb-1.5 text-xs font-semibold">What dancers will read</p>
            <ul className="text-muted list-disc space-y-1 pl-4 text-xs">
              {explainJudging(c).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          {c.method !== "none" && (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1.5 text-xs font-semibold">Winner prizes (optional)</legend>
              {PRIZE_PLACES.map((place, i) => (
                <Field
                  key={place}
                  label={place}
                  value={c.prizes[i] ?? ""}
                  maxLength={PRIZE_MAX}
                  placeholder={
                    i === 0 ? "For example: ₹10,000 and a trophy" : "Cash, a trophy or a gift"
                  }
                  onChange={(e) =>
                    patch(c.id, { prizes: c.prizes.map((p, j) => (j === i ? e.target.value : p)) })
                  }
                />
              ))}
              {errors[`${c.id}.prizes`] && (
                <p role="alert" className="text-danger text-xs">
                  {errors[`${c.id}.prizes`]}
                </p>
              )}
              <p className="text-muted text-xs">Shown to everyone under How it is judged.</p>
            </fieldset>
          )}
          <TextAreaField
            label="Your own explanation (optional)"
            value={c.judgingNote}
            maxLength={JUDGING_NOTE_MAX}
            placeholder="For example: Judges look for originality and footwork. Bring your own music."
            error={errors[`${c.id}.judgingNote`]}
            onChange={(e) => patch(c.id, { judgingNote: e.target.value })}
          />
          <p className="text-muted text-xs">
            {c.judgingNote.length}/{JUDGING_NOTE_MAX} · shown on the event page under the automatic
            text. {templates[c.format].about}.
          </p>
        </fieldset>
      ))}
    </div>
  );
}

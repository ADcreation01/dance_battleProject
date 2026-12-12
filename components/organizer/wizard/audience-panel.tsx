"use client";

import { Ticket } from "lucide-react";
import { Field } from "@/components/ui/field";
import type { EventDraft } from "@/lib/events/draft";
import { updateDraft } from "@/lib/events/draft-store";

const num = (value: string) => (value === "" ? NaN : Number(value.replace(/\D/g, "")));
const show = (n: number) => (Number.isFinite(n) ? String(n) : "");

/**
 * EVT-1: tickets for people who only watch. Dancers pay per category; the audience has one price
 * and a number of places for the whole event. They pay, get a QR ticket and show it at the gate.
 */
export function AudiencePanel({ draft, error }: { draft: EventDraft; error?: string }) {
  const { audience } = draft;
  const set = (patch: Partial<typeof audience>) =>
    updateDraft((d) => ({ ...d, audience: { ...d.audience, ...patch } }));

  return (
    <section
      aria-label="Audience tickets"
      className="rounded-card bg-surface flex flex-col gap-3 border p-3.5"
    >
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={audience.on}
          onChange={(e) => set({ on: e.target.checked })}
          className="accent-primary mt-0.5 size-5 shrink-0"
        />
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-semibold">
            <Ticket aria-hidden className="text-accent size-4.5" />
            Sell audience tickets
          </span>
          <span className="text-muted block text-xs">
            For people who come to watch. One ticket per person, paid and approved like a dancer
            entry, with a QR ticket for the gate.
          </span>
        </span>
      </label>

      {audience.on && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Ticket price (₹)"
              inputMode="numeric"
              value={show(audience.priceRupees)}
              onChange={(e) => set({ priceRupees: num(e.target.value) })}
            />
            <Field
              label="Audience places"
              inputMode="numeric"
              value={show(audience.seats)}
              onChange={(e) => set({ seats: num(e.target.value) })}
            />
          </div>
          {error && (
            <p role="alert" className="text-danger text-xs">
              {error}
            </p>
          )}
          <p className="text-muted text-xs">
            Enter 0 for a free ticket. Tickets are on sale until the event day ends, or until the
            places are gone.
          </p>
        </>
      )}
    </section>
  );
}

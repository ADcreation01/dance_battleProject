"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { NO_CONNECTION } from "@/lib/actions/result";
import { sendLead } from "@/lib/data/leads";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import { eventTypes } from "@/lib/validation/event-types";
import type { Lead, LeadInput } from "@/lib/validation/lead";

const empty = {
  name: "",
  phone: "",
  city: "",
  organization: "",
  eventType: "",
  expectedDate: "",
  message: "",
  website: "",
};

/** Loads the validation rules on the first Send, so they do not slow the page down. */
const resolver: Resolver<LeadInput, unknown, Lead> = async (values, context, options) => {
  const [{ standardSchemaResolver }, { leadSchema }] = await Promise.all([
    import("@hookform/resolvers/standard-schema"),
    import("@/lib/validation/lead"),
  ]);
  const validate = standardSchemaResolver<LeadInput, unknown, Lead>(leadSchema);
  return validate(values, context, options);
};

/** PUB-4: the "Talk to us" form. */
export function LeadForm() {
  const [done, setDone] = useState(false);
  const [saveError, setSaveError] = useState("");
  const ready = useHydrated();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeadInput, unknown, Lead>({
    resolver,
    // The select starts on "Choose one", which the schema rejects until changed.
    defaultValues: empty as unknown as LeadInput,
  });

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
        <Check aria-hidden className="text-success size-12" />
        <p className="display-title text-3xl">Thank you</p>
        {hasSupabase ? (
          <p className="text-muted max-w-sm text-[13px]">
            We have your request. We will call you soon.
          </p>
        ) : (
          <p className="text-warning max-w-sm text-[13px]">Preview only: nothing was sent.</p>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            reset();
            setDone(false);
          }}
        >
          Fill it in again
        </Button>
      </div>
    );
  }

  return (
    <form
      // Never "get": that would put the name and phone number in the address.
      method="post"
      noValidate
      onSubmit={handleSubmit(async (data) => {
        if (hasSupabase) {
          setSaveError("");
          const result = await getSupabase()
            .then((db) => sendLead(db, data))
            .catch(() => ({ ok: false as const, message: NO_CONNECTION }));
          if (!result.ok) {
            setSaveError(result.message);
            return;
          }
        }
        setDone(true);
      })}
      className="grid gap-3.5 sm:grid-cols-2"
    >
      <Field
        label="Your name"
        autoComplete="name"
        error={errors.name?.message}
        {...register("name")}
      />
      <Field
        label="Phone or WhatsApp"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        icon={<span aria-hidden>+91</span>}
        error={errors.phone?.message}
        {...register("phone")}
      />
      <Field
        label="City"
        autoComplete="address-level2"
        error={errors.city?.message}
        {...register("city")}
      />
      <Field
        label="Studio, crew or company (optional)"
        autoComplete="organization"
        error={errors.organization?.message}
        {...register("organization")}
      />
      <SelectField label="Event type" error={errors.eventType?.message} {...register("eventType")}>
        <option value="">Choose one</option>
        {eventTypes.map((type) => (
          <option key={type}>{type}</option>
        ))}
      </SelectField>
      <Field
        label="Expected date (optional)"
        type="date"
        error={errors.expectedDate?.message}
        {...register("expectedDate")}
      />
      <div className="sm:col-span-2">
        <TextAreaField
          label="Message (optional)"
          placeholder="Venue, number of dancers, what you need help with"
          error={errors.message?.message}
          {...register("message")}
        />
      </div>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <div aria-hidden className="hidden">
        <input tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      {saveError && (
        <p role="alert" className="text-danger text-[13px] sm:col-span-2">
          {saveError}
        </p>
      )}
      <Button
        type="submit"
        disabled={!ready || isSubmitting}
        className="sm:justify-self-start sm:px-10"
      >
        {isSubmitting ? "Sending…" : "Send"}
      </Button>
    </form>
  );
}

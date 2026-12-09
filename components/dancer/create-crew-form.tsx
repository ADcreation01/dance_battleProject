"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button, buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { useSession } from "@/lib/auth/session";
import { createCrew } from "@/lib/data/my-crew";
import { hasSupabase } from "@/lib/supabase/env";
import { lazyResolver } from "@/lib/forms/lazy-resolver";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { crewStyles, type CrewDetails, type CrewInput } from "@/lib/validation/crew";

const resolver = lazyResolver<CrewInput, CrewDetails>(async () => {
  const [{ standardSchemaResolver }, { crewSchema }] = await Promise.all([
    import("@hookform/resolvers/standard-schema"),
    import("@/lib/validation/crew"),
  ]);
  return standardSchemaResolver<CrewInput, unknown, CrewDetails>(crewSchema);
});

/** PRO-2: create a crew and become its captain. */
export function CreateCrewForm() {
  const ready = useHydrated();
  const [styles, setStyles] = useState<string[]>([]);
  const [styleError, setStyleError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { session } = useSession();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CrewInput, unknown, CrewDetails>({ resolver, defaultValues: { name: "", city: "" } });

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
        <Check aria-hidden className="text-success size-12" />
        <p className="display-title text-3xl">Crew created</p>
        {!hasSupabase && (
          <p className="text-warning max-w-72 text-[13px]">Preview only: nothing was saved.</p>
        )}
        <Link href="/dancer/me" className={buttonClass({ variant: "secondary" })}>
          Back to my profile
        </Link>
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(async (data) => {
        if (styles.length === 0) {
          setStyleError("Pick at least one style.");
          return;
        }
        if (hasSupabase) {
          if (!session) {
            setSaveError("Log in to create a crew.");
            return;
          }
          setSaveError("");
          setBusy(true);
          const result = await createCrew({
            userId: session.userId,
            name: data.name,
            city: data.city,
            styles,
          });
          setBusy(false);
          if (!result.ok) {
            setSaveError(result.message);
            return;
          }
        }
        setDone(true);
      })}
      className="flex flex-col gap-3.5"
    >
      <Field label="Crew name" error={errors.name?.message} {...register("name")} />
      <Field
        label="City"
        autoComplete="address-level2"
        error={errors.city?.message}
        {...register("city")}
      />
      <fieldset>
        <legend className="text-muted mb-1.5 text-xs font-medium">Styles</legend>
        <div className="flex flex-wrap gap-2">
          {crewStyles.map((style) => (
            <Chip
              key={style}
              selected={styles.includes(style)}
              onClick={() => {
                setStyleError("");
                setStyles((current) =>
                  current.includes(style)
                    ? current.filter((s) => s !== style)
                    : [...current, style],
                );
              }}
            >
              {style}
            </Chip>
          ))}
        </div>
        {styleError && (
          <p role="alert" className="text-danger mt-1.5 text-xs">
            {styleError}
          </p>
        )}
      </fieldset>
      <p className="text-muted text-xs">
        You become the captain. Invite members after you create it.
      </p>
      {saveError && (
        <p role="alert" className="text-danger text-[13px]">
          {saveError}
        </p>
      )}
      <Button type="submit" disabled={!ready || busy} block>
        Create crew
      </Button>
    </form>
  );
}

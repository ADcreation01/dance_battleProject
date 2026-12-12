"use client";

import { Clock, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { PosterArt } from "@/components/stage/poster-art";
import { Button, buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { missingSentence } from "@/lib/artist/profile-ready";
import { useSession } from "@/lib/auth/session";
import { useArtistReady } from "@/lib/data/artist-ready";
import { startRegistration } from "@/lib/data/registrations";
import { lazyResolver } from "@/lib/forms/lazy-resolver";
import { formatDate, formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import type { MockCategory, MockEvent } from "@/lib/mock/data";
import { useRosterCrew } from "@/lib/data/roster-crew";
import type { Register, RegisterInput } from "@/lib/validation/registration";
import { ActionBar } from "./action-bar";
import { Steps } from "./steps";

// What the account profile will fill in from step 4. Sample values until then.
const sampleProfile = { fullName: "Rahul Shetty", phone: "98450 12345", city: "Bengaluru" };

const resolver = lazyResolver<RegisterInput, Register>(async () => {
  const [{ standardSchemaResolver }, { registerSchema }] = await Promise.all([
    import("@hookform/resolvers/standard-schema"),
    import("@/lib/validation/registration"),
  ]);
  return standardSchemaResolver<RegisterInput, unknown, Register>(registerSchema);
});

/** REG-1 and REG-2: one screen to choose a category and enter the details. */
export function RegisterForm({
  event,
  categories,
  initialCategoryId,
}: {
  event: MockEvent;
  categories: MockCategory[];
  initialCategoryId: string;
}) {
  const router = useRouter();
  const ready = useHydrated();
  const { session } = useSession();
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [roster, setRoster] = useState<string[]>([]);
  const [rosterError, setRosterError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);

  const category = categories.find((c) => c.id === categoryId) ?? categories[0]!;
  const isCrew = Boolean(category.perCrew);
  // Audience tickets are for people who only watch: no dancer name, no roster.
  const isAudience = category.format === "audience";
  const crew = useRosterCrew();
  // REG-1: dancers need a filled artist profile; the database checks it again on submit.
  const artistReady = useArtistReady();
  const needsProfile = !isAudience && artistReady.status === "missing";
  const checkingProfile = !isAudience && artistReady.status === "loading";
  const size = category.teamSize ?? 5;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RegisterInput, unknown, Register>({
    resolver,
    defaultValues: {
      displayName: session?.name ?? "",
      ...sampleProfile,
      agree: false,
    },
  });

  const toggle = (name: string) => {
    setRosterError("");
    setRoster((current) =>
      current.includes(name) ? current.filter((n) => n !== name) : [...current, name],
    );
  };

  const onValid = async (data: Register) => {
    if (isCrew) {
      if (roster.length !== size) {
        setRosterError(`Pick exactly ${size} dancers. You picked ${roster.length}.`);
        return;
      }
    }
    setSubmitError("");
    setBusy(true);
    const created = await startRegistration({
      categoryId: category.id,
      displayName:
        isCrew && crew ? crew.name : isAudience ? session?.name || "Audience" : data.displayName,
      roster: isCrew ? roster : undefined,
      crewId: isCrew ? crew?.id : undefined,
    });
    if (!created.ok) {
      setBusy(false);
      setSubmitError(created.message);
      return;
    }
    router.push(`/dancer/entries/${created.data.id}/pay`);
  };

  return (
    <form
      method="post"
      noValidate
      onSubmit={(submitEvent) => {
        // A crew registers under its own name, which the form does not ask for.
        if (isCrew && crew) setValue("displayName", crew.name);
        if (isAudience) setValue("displayName", session?.name || "Audience");
        return handleSubmit(onValid)(submitEvent);
      }}
      className="flex flex-col gap-3.5"
    >
      <Steps current={1} />

      <div className="rounded-card bg-surface flex items-center gap-3.5 border p-3.5">
        <PosterArt art={event.art} className="size-14 shrink-0 rounded-2xl" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{event.name}</p>
          <p className="text-muted truncate text-xs">
            {formatDate(event.startsAt)} · {event.venue}
          </p>
        </div>
      </div>

      {needsProfile && artistReady.status === "missing" && (
        <div
          role="alert"
          className="rounded-card border-warning/60 bg-surface flex flex-col gap-3 border p-4"
        >
          <div>
            <p className="font-semibold">Complete your artist profile first</p>
            <p className="text-muted mt-1 text-[13px]">
              Dancers register with a filled artist profile. {missingSentence(artistReady.missing)}
            </p>
          </div>
          <Link
            href="/artist"
            className={`${buttonClass({ variant: "secondary", size: "sm" })} self-start`}
          >
            Open artist profile
          </Link>
        </div>
      )}

      <fieldset>
        <legend className="text-muted mb-1.5 text-xs font-medium">Category</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Chip
              key={c.id}
              selected={c.id === category.id}
              disabled={c.seatsLeft === 0}
              onClick={() => {
                setCategoryId(c.id);
                setRosterError("");
              }}
              className="disabled:opacity-40"
            >
              {c.name}
              {c.seatsLeft === 0 && " (full)"}
            </Chip>
          ))}
        </div>
      </fieldset>

      {isCrew ? (
        crew ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-muted mb-1.5 text-xs font-medium">
              Roster for {crew.name}: pick {size} dancers
            </legend>
            {crew.members.map((member) => (
              <label
                key={member.key}
                className="rounded-control bg-surface has-checked:border-primary has-checked:bg-primary-deep flex min-h-14 items-center gap-3 border px-4"
              >
                <input
                  type="checkbox"
                  checked={roster.includes(member.key)}
                  onChange={() => toggle(member.key)}
                  className="accent-primary size-4.5"
                />
                <span className="flex-1 font-semibold">{member.name}</span>
                <span className="text-muted text-xs">{member.role}</span>
              </label>
            ))}
            <p
              role={rosterError ? "alert" : undefined}
              className={rosterError ? "text-danger text-xs" : "text-muted text-xs"}
            >
              {rosterError ||
                `${roster.length} of ${size} picked. Each dancer gets an invite to confirm.`}
            </p>
          </fieldset>
        ) : (
          <div className="rounded-card bg-surface flex flex-col gap-2 border p-4">
            <p className="flex items-center gap-2 font-semibold">
              <Users aria-hidden className="size-4.5" />
              Crew entries need a crew captain
            </p>
            <p className="text-muted text-[13px]">
              Create your crew first, or ask your captain to register. You can also pick a solo
              category above.
            </p>
            <Link href="/crew/new" className={buttonClass({ variant: "secondary", size: "sm" })}>
              Create a crew
            </Link>
          </div>
        )
      ) : isAudience ? null : (
        <Field
          label="Dancer name (shown on screen)"
          maxLength={24}
          autoComplete="nickname"
          error={errors.displayName?.message}
          {...register("displayName")}
        />
      )}

      <Field
        label="Full name"
        autoComplete="name"
        error={errors.fullName?.message}
        {...register("fullName")}
      />
      <Field
        label="Phone"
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

      <div>
        <label className="flex min-h-11 items-start gap-3 py-1.5 text-[13px]">
          <input
            type="checkbox"
            className="accent-primary mt-0.5 size-5 shrink-0"
            aria-describedby={errors.agree ? "agree-error" : undefined}
            {...register("agree")}
          />
          {isAudience
            ? "I agree to the event rules and ticket terms."
            : "I agree to the event rules, and that my name and results appear on the live screens."}
        </label>
        {errors.agree && (
          <p id="agree-error" role="alert" className="text-danger text-xs">
            {errors.agree.message}
          </p>
        )}
      </div>

      <p className="text-muted flex gap-2 text-xs">
        <Clock aria-hidden className="size-4 shrink-0" />
        Next you pay the organizer, then upload the screenshot. Your QR ticket arrives once the
        organizer approves it.
      </p>

      {submitError && (
        <p role="alert" className="text-danger text-[13px]">
          {submitError}
        </p>
      )}

      <ActionBar>
        <p className="text-muted text-xs">
          To pay
          <span className="display-name text-foreground block text-2xl">
            {formatPrice(category.pricePaise)}
          </span>
        </p>
        <Button
          type="submit"
          disabled={!ready || busy || (isCrew && !crew) || needsProfile || checkingProfile}
          className="h-14 flex-1 text-base"
        >
          {isAudience ? "Get my ticket" : "Continue to payment"}
        </Button>
      </ActionBar>
    </form>
  );
}

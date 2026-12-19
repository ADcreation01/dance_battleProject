"use client";

import { Clock, Ticket, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { PosterArt } from "@/components/stage/poster-art";
import { Button, buttonClass } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { PageSkeleton } from "@/components/ui/states";
import { missingSentence } from "@/lib/artist/profile-ready";
import { useSession } from "@/lib/auth/session";
import { useArtistReady } from "@/lib/data/artist-ready";
import { type RegistrantDetails, useRegistrantDetails } from "@/lib/data/registrant-details";
import { startRegistration } from "@/lib/data/registrations";
import { useRosterCrew } from "@/lib/data/roster-crew";
import { lazyResolver } from "@/lib/forms/lazy-resolver";
import { formatDate, formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { formatLabels, type MockCategory, type MockEvent } from "@/lib/mock/data";
import { hasSupabase } from "@/lib/supabase/env";
import { groupByStyle } from "@/lib/events/styles";
import { cn } from "@/lib/utils";
import type { Register, RegisterInput } from "@/lib/validation/registration";
import { ActionBar } from "./action-bar";
import { Steps } from "./steps";

const resolver = lazyResolver<RegisterInput, Register>(async () => {
  const [{ standardSchemaResolver }, { registerSchema }] = await Promise.all([
    import("@hookform/resolvers/standard-schema"),
    import("@/lib/validation/registration"),
  ]);
  return standardSchemaResolver<RegisterInput, unknown, Register>(registerSchema);
});

type Mode = "artist" | "audience";

/**
 * REG-1 and REG-2. An artist registers in one or more categories (one payment, one ticket), or buys
 * an audience ticket. A person who is not an artist can only buy the audience ticket. The form
 * starts from what the person saved in their profile; anything not saved stays blank.
 */
export function RegisterForm({
  event,
  categories,
  initialCategoryId,
}: {
  event: MockEvent;
  categories: MockCategory[];
  initialCategoryId: string;
}) {
  const details = useRegistrantDetails();
  if (!details.ready) return <PageSkeleton />;
  return (
    <RegisterFormBody
      event={event}
      categories={categories}
      initialCategoryId={initialCategoryId}
      details={details}
    />
  );
}

function RegisterFormBody({
  event,
  categories,
  initialCategoryId,
  details,
}: {
  event: MockEvent;
  categories: MockCategory[];
  initialCategoryId: string;
  details: RegistrantDetails;
}) {
  const router = useRouter();
  const ready = useHydrated();
  const { session } = useSession();
  const [now] = useState(() => Date.now());
  const isOpen = (c: MockCategory) => c.seatsLeft > 0 && Date.parse(c.closesAt) > now;

  const audienceCategory = categories.find((c) => c.format === "audience" && isOpen(c));
  const competing = categories.filter((c) => c.format !== "audience");
  // Only an artist can compete. The preview has no accounts to check, so it lets everyone through.
  const isArtist = !hasSupabase || Boolean(session?.accountRoles.includes("artist"));
  const canCompete = isArtist && competing.some(isOpen);
  const initial = categories.find((c) => c.id === initialCategoryId);

  const [mode, setMode] = useState<Mode>(
    initial?.format === "audience" || !canCompete ? "audience" : "artist",
  );
  const [selected, setSelected] = useState<string[]>(
    initial && initial.format !== "audience" && isOpen(initial) ? [initial.id] : [],
  );
  const [roster, setRoster] = useState<string[]>([]);
  const [rosterError, setRosterError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [pickError, setPickError] = useState("");
  const [busy, setBusy] = useState(false);

  const isAudience = mode === "audience";
  const chosen = competing.filter((c) => selected.includes(c.id));
  // A crew category is registered on its own, by the captain; solo categories can be combined.
  const crewCategory = chosen.length === 1 && chosen[0]?.perCrew ? chosen[0] : undefined;
  const isCrew = Boolean(crewCategory);
  const crew = useRosterCrew();
  const size = crewCategory?.teamSize ?? 5;
  const totalPaise = isAudience
    ? (audienceCategory?.pricePaise ?? 0)
    : chosen.reduce((sum, c) => sum + c.pricePaise, 0);

  // REG-1: artists need a filled artist profile; the database checks it again on submit.
  const artistReady = useArtistReady();
  const needsProfile = !isAudience && artistReady.status === "missing";
  const checkingProfile = !isAudience && artistReady.status === "loading";

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RegisterInput, unknown, Register>({
    resolver,
    defaultValues: {
      displayName: details.fullName,
      fullName: details.fullName,
      phone: details.phone,
      city: details.city,
      agree: false,
    },
  });

  const toggleCategory = (c: MockCategory) => {
    setPickError("");
    setRosterError("");
    setSelected((current) => {
      if (current.includes(c.id)) return current.filter((id) => id !== c.id);
      // A crew category stands alone; picking one clears the rest, and picking a solo one clears it.
      if (c.perCrew) return [c.id];
      return [...current.filter((id) => !competing.find((x) => x.id === id)?.perCrew), c.id];
    });
  };

  const toggleDancer = (name: string) => {
    setRosterError("");
    setRoster((current) =>
      current.includes(name) ? current.filter((n) => n !== name) : [...current, name],
    );
  };

  const onValid = async (data: Register) => {
    if (isAudience) {
      if (!audienceCategory) return;
    } else {
      if (chosen.length === 0) {
        setPickError("Pick at least one category.");
        return;
      }
      if (isCrew && roster.length !== size) {
        setRosterError(`Pick exactly ${size} dancers. You picked ${roster.length}.`);
        return;
      }
    }
    setSubmitError("");
    setBusy(true);
    const created = await startRegistration(
      isAudience
        ? {
            categoryId: audienceCategory!.id,
            displayName: data.fullName || session?.name || "Audience",
            // A person who is not an artist: the typed name and city go on their profile.
            buyer: isArtist
              ? undefined
              : { fullName: data.fullName, phone: data.phone, city: data.city },
          }
        : {
            categoryId: chosen[0]!.id,
            categoryIds: chosen.map((c) => c.id),
            displayName: isCrew && crew ? crew.name : data.displayName,
            roster: isCrew ? roster : undefined,
            crewId: isCrew ? crew?.id : undefined,
          },
    );
    if (!created.ok) {
      setBusy(false);
      setSubmitError(created.message);
      return;
    }
    router.push(`/dancer/entries/${created.data.id}/pay`);
  };

  const header = (
    <div className="rounded-card bg-surface from-primary-deep/60 relative flex items-center gap-3.5 overflow-hidden border bg-gradient-to-br to-transparent p-3.5">
      <PosterArt art={event.art} className="size-14 shrink-0 rounded-2xl shadow-lg" />
      <div className="min-w-0">
        <p className="truncate font-semibold">{event.name}</p>
        <p className="text-muted truncate text-xs">
          {formatDate(event.startsAt)} · {event.venue}
        </p>
      </div>
    </div>
  );

  // Nothing to register for: not an artist and no audience tickets on sale.
  if (!canCompete && !audienceCategory) {
    return (
      <div className="flex flex-col gap-3.5">
        <Steps current={1} />
        {header}
        <div role="status" className="rounded-card bg-surface flex flex-col gap-3 border p-4">
          <div>
            <p className="font-semibold">
              {isArtist ? "Nothing is open right now" : "Registering is for artists"}
            </p>
            <p className="text-muted mt-1 text-[13px]">
              {isArtist
                ? "Every category is full or closed. Check the event page for updates."
                : "Turn on your artist profile to enter a category. This event has no audience tickets on sale."}
            </p>
          </div>
          {!isArtist && (
            <Link
              href="/artist/edit"
              className={`${buttonClass({ variant: "secondary", size: "sm" })} self-start`}
            >
              Open artist profile
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={(submitEvent) => {
        // A crew registers under its own name, which the form does not ask for.
        if (isCrew && crew) setValue("displayName", crew.name);
        // An audience ticket has no stage name; the schema still needs something.
        if (isAudience) setValue("displayName", details.fullName || session?.name || "Audience");
        return handleSubmit(onValid)(submitEvent);
      }}
      className="flex flex-col gap-3.5"
    >
      <Steps current={1} />
      {header}

      {canCompete && audienceCategory && (
        <div
          role="group"
          aria-label="How are you joining?"
          className="bg-surface-raised grid grid-cols-2 gap-1 rounded-full border p-1"
        >
          {(
            [
              ["artist", "Register as artist", Trophy],
              ["audience", "Buy audience ticket", Ticket],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => {
                setMode(value);
                setSubmitError("");
              }}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-semibold",
                mode === value ? "bg-primary text-primary-foreground" : "text-muted",
              )}
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </button>
          ))}
        </div>
      )}

      {!isArtist && audienceCategory && (
        <p className="text-muted text-[13px]">
          This is an audience ticket. Want to compete?{" "}
          <Link href="/artist/edit" className="text-foreground font-semibold underline">
            Turn on your artist profile
          </Link>
          .
        </p>
      )}

      {needsProfile && artistReady.status === "missing" && (
        <div
          role="alert"
          className="rounded-card border-warning/60 bg-surface flex flex-col gap-3 border p-4"
        >
          <div>
            <p className="font-semibold">Complete your artist profile first</p>
            <p className="text-muted mt-1 text-[13px]">
              Artists register with a filled artist profile. {missingSentence(artistReady.missing)}
            </p>
          </div>
          <Link
            href="/artist/edit"
            className={`${buttonClass({ variant: "secondary", size: "sm" })} self-start`}
          >
            Open artist profile
          </Link>
        </div>
      )}

      {isAudience ? (
        <div className="rounded-card bg-surface flex items-center gap-3 border p-4">
          <Ticket aria-hidden className="text-accent size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Audience ticket</p>
            <p className="text-muted text-xs">
              For watching only. {audienceCategory?.seatsLeft} places left.
            </p>
          </div>
          <p className="display-name text-lg">{formatPrice(audienceCategory?.pricePaise ?? 0)}</p>
        </div>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 flex items-center gap-2">
            <span className="bg-primary text-primary-foreground grid size-6 place-items-center rounded-full text-xs font-bold">
              1
            </span>
            <span className="display-name text-lg">Categories: pick one or more</span>
          </legend>
          {groupByStyle(competing).map((group) => (
            <div key={group.style || "other"} className="flex flex-col gap-2">
              {group.style && (
                <p className="text-accent mt-1 text-[11px] font-bold tracking-wider uppercase">
                  {group.style}
                </p>
              )}
              {group.categories.map((c) => {
                const open = isOpen(c);
                return (
                  <label
                    key={c.id}
                    className={cn(
                      "rounded-control bg-surface has-checked:border-primary has-checked:bg-primary-deep has-checked:shadow-[0_8px_30px_-12px_var(--color-primary)] flex min-h-16 cursor-pointer items-center gap-3 border px-4 py-2.5 transition-[background-color,border-color,box-shadow] duration-150",
                      !open && "opacity-40",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(c.id)}
                      disabled={!open}
                      onChange={() => toggleCategory(c)}
                      className="accent-primary size-5 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{c.name}</span>
                      <span className="text-muted block text-xs">
                        {formatLabels[c.format]}
                        {c.perCrew ? " · crew captain registers" : ""}
                        {!open ? (c.seatsLeft === 0 ? " · full" : " · closed") : ""}
                      </span>
                    </span>
                    <span className="bg-background/60 display-name rounded-full border px-3 py-1.5 text-base">
                      {formatPrice(c.pricePaise)}
                    </span>
                  </label>
                );
              })}
            </div>
          ))}
          <p
            role={pickError ? "alert" : undefined}
            className={pickError ? "text-danger text-xs" : "text-muted text-xs"}
          >
            {pickError ||
              (chosen.length > 1
                ? `${chosen.length} categories: one payment and one ticket for all of them.`
                : "Pick as many as you like. You pay once and get one ticket for the event.")}
          </p>
        </fieldset>
      )}

      {!isAudience &&
        isCrew &&
        (crew ? (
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
                  onChange={() => toggleDancer(member.key)}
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
        ))}

      <div className="flex items-center gap-2 pt-1">
        <span className="bg-primary text-primary-foreground grid size-6 place-items-center rounded-full text-xs font-bold">
          {isAudience ? 1 : 2}
        </span>
        <h2 className="display-name text-lg">Your details</h2>
      </div>
      {!isAudience && !isCrew && (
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

      <div className="rounded-control bg-surface border p-3.5">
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
            {formatPrice(totalPaise)}
          </span>
        </p>
        <Button
          type="submit"
          disabled={
            !ready ||
            busy ||
            (!isAudience && isCrew && !crew) ||
            needsProfile ||
            checkingProfile ||
            (isAudience && !audienceCategory)
          }
          className="h-14 flex-1 text-base"
        >
          {isAudience ? "Get my ticket" : "Continue to payment"}
        </Button>
      </ActionBar>
    </form>
  );
}

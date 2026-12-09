"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button, buttonClass } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { lazyResolver } from "@/lib/forms/lazy-resolver";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import type {
  OrganizerApplication,
  OrganizerApplicationInput,
} from "@/lib/validation/registration";

const resolver = lazyResolver<OrganizerApplicationInput, OrganizerApplication>(async () => {
  const [{ standardSchemaResolver }, { organizerApplicationSchema }] = await Promise.all([
    import("@hookform/resolvers/standard-schema"),
    import("@/lib/validation/registration"),
  ]);
  return standardSchemaResolver<OrganizerApplicationInput, unknown, OrganizerApplication>(
    organizerApplicationSchema,
  );
});

/** ORG-1: a dancer applies to run events. The super admin approves or rejects with a reason. */
export function BecomeOrganizerForm() {
  const [done, setDone] = useState(false);
  const ready = useHydrated();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OrganizerApplicationInput, unknown, OrganizerApplication>({
    resolver,
    defaultValues: { name: "", city: "", phone: "", social: "", upiId: "" },
  });

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
        <Check aria-hidden className="text-success size-12" />
        <p className="display-title text-3xl">Application sent</p>
        <p className="text-muted max-w-72 text-[13px]">
          We check every application and tell you the result here and by email. If it is rejected,
          you will see why.
        </p>
        <p className="text-warning max-w-72 text-[13px]">
          Preview only: nothing was sent. Applications are saved in step 4.
        </p>
        <Link href="/dancer" className={buttonClass({ variant: "secondary" })}>
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(() => setDone(true))}
      className="flex flex-col gap-3.5"
    >
      <p className="text-muted text-[13px]">
        Tell us who you are. Once approved you can create events and receive payments by UPI.
      </p>
      <Field
        label="Organizer or collective name"
        autoComplete="organization"
        error={errors.name?.message}
        {...register("name")}
      />
      <Field
        label="City"
        autoComplete="address-level2"
        error={errors.city?.message}
        {...register("city")}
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
        label="Instagram or website"
        placeholder="@yourhandle or a link"
        autoCapitalize="none"
        autoCorrect="off"
        error={errors.social?.message}
        {...register("social")}
      />
      <Field
        label="UPI ID for payments"
        placeholder="name@bank"
        autoCapitalize="none"
        autoCorrect="off"
        className="font-mono"
        error={errors.upiId?.message}
        {...register("upiId")}
      />
      <Button type="submit" disabled={!ready} block>
        Send application
      </Button>
    </form>
  );
}

"use client";

import { Check, Clock, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button, buttonClass } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/states";
import { NO_CONNECTION } from "@/lib/actions/result";
import { refreshSession, useSession } from "@/lib/auth/session";
import {
  applyAsOrganizer,
  fetchMyApplication,
  type MyApplication,
} from "@/lib/data/organizer-application";
import { lazyResolver } from "@/lib/forms/lazy-resolver";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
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

type Loaded = { userId: string; application: MyApplication | null; failed?: boolean };

/** ORG-1: a dancer applies to run events. The super admin approves or rejects with a reason. */
export function BecomeOrganizerForm() {
  const [done, setDone] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const ready = useHydrated();
  const { session } = useSession();
  const userId = session?.userId;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OrganizerApplicationInput, unknown, OrganizerApplication>({
    resolver,
    defaultValues: { name: "", city: "", phone: "", social: "", upiId: "" },
  });

  // An account has one application, so show where it stands instead of an empty form.
  useEffect(() => {
    if (!hasSupabase || !userId) return;
    let stale = false;
    void getSupabase()
      .then((db) => fetchMyApplication(db, userId))
      .then((application) => {
        if (stale) return;
        setLoaded({ userId, application });
        // Approval adds a role; reload it so "My events" opens.
        if (application?.status === "approved") void refreshSession();
      })
      .catch(() => {
        if (!stale) setLoaded({ userId, application: null, failed: true });
      });
    return () => {
      stale = true;
    };
  }, [userId, attempt]);

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
        <Check aria-hidden className="text-success size-12" />
        <p className="display-title text-3xl">Application sent</p>
        <p className="text-muted max-w-72 text-[13px]">
          We check every application. Open this page again to see the result. If it is rejected, you
          will see why.
        </p>
        {!hasSupabase && (
          <p className="text-warning max-w-72 text-[13px]">Preview only: nothing was sent.</p>
        )}
        <Link href="/dancer" className={buttonClass({ variant: "secondary" })}>
          Back to home
        </Link>
      </div>
    );
  }

  if (hasSupabase) {
    if (!loaded || loaded.userId !== userId) {
      return (
        <div role="status" className="flex flex-col gap-3">
          <span className="sr-only">Loading</span>
          <Skeleton className="h-13" />
          <Skeleton className="h-13" />
          <Skeleton className="h-13" />
        </div>
      );
    }
    if (loaded.failed) {
      return (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p role="alert" className="text-danger max-w-72 text-[13px]">
            Could not load this page. Check your connection and try again.
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              setLoaded(null);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      );
    }
    if (loaded.application) return <ApplicationStatus application={loaded.application} />;
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(async (data) => {
        if (hasSupabase) {
          if (!userId) {
            setSaveError("Log in to send your application.");
            return;
          }
          setSaveError("");
          const result = await getSupabase()
            .then((db) => applyAsOrganizer(db, userId, data))
            .catch(() => ({ ok: false as const, message: NO_CONNECTION }));
          if (!result.ok) {
            setSaveError(result.message);
            return;
          }
          if (result.data === "already") {
            // Sent earlier, perhaps from another phone: show that one.
            setLoaded(null);
            setAttempt((n) => n + 1);
            return;
          }
        }
        setDone(true);
      })}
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
      {saveError && (
        <p role="alert" className="text-danger text-[13px]">
          {saveError}
        </p>
      )}
      <Button type="submit" disabled={!ready || isSubmitting} block>
        {isSubmitting ? "Sending…" : "Send application"}
      </Button>
    </form>
  );
}

const views = {
  pending: { Icon: Clock, tone: "text-warning", title: "Waiting for review" },
  approved: { Icon: Check, tone: "text-success", title: "You are approved" },
  rejected: { Icon: X, tone: "text-danger", title: "Not approved" },
  suspended: { Icon: X, tone: "text-danger", title: "Account suspended" },
};

function ApplicationStatus({ application }: { application: MyApplication }) {
  const { status, name, reason } = application;
  const { Icon, tone, title } = views[status];
  const refused = status === "rejected" || status === "suspended";
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
      <Icon aria-hidden className={`${tone} size-12`} />
      <p className="display-title text-3xl">{title}</p>
      <p className="text-muted max-w-72 text-[13px] break-words">
        {status === "pending" &&
          `We have your application for ${name}. Open this page again to see the result.`}
        {status === "approved" && `${name} can now create events.`}
        {refused && (reason ? `Reason: ${reason}` : `This is about ${name}.`)}
      </p>
      {status === "approved" ? (
        <Link href="/organizer" className={buttonClass({})}>
          Go to my events
        </Link>
      ) : (
        <Link
          href={refused ? "/for-organizers#contact" : "/dancer"}
          className={buttonClass({ variant: "secondary" })}
        >
          {refused ? "Talk to us" : "Back to home"}
        </Link>
      )}
    </div>
  );
}

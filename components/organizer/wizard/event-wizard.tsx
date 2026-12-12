"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { useSession } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { bankStarted, publishIssues } from "@/lib/events/draft";
import { resetDraft, updateDraft, useDraft } from "@/lib/events/draft-store";
import {
  fetchDraft,
  fetchOrganizerAccount,
  publishDraft,
  saveDraft,
  type OrganizerAccount,
} from "@/lib/data/event-builder";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import type { Errors } from "@/lib/validation/event";
import { StepCategories } from "./step-categories";
import { StepDetails } from "./step-details";
import { StepFormat } from "./step-format";
import { StepJudges } from "./step-judges";
import { StepPublish } from "./step-publish";
import { WizardSteps } from "./wizard-steps";

const labels = ["Details", "Categories", "Format", "Judges", "Publish"] as const;

/**
 * EVT-1: five steps. The draft is saved on every change and each step is checked when the
 * organizer taps Next; publishing needs poster, date, venue, one category and a payment method.
 */
export function EventWizard({ draftId }: { draftId?: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const draft = useDraft();
  const { session } = useSession();
  const [found, setErrors] = useState<Errors>({});
  const [checking, setChecking] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);
  // Live: the organizer account the event is saved under. undefined while it loads, null if none.
  const [organizer, setOrganizer] = useState<OrganizerAccount | null | undefined>(
    hasSupabase ? undefined : null,
  );
  const [opened, setOpened] = useState(!hasSupabase || !draftId);

  const userId = session?.userId;
  useEffect(() => {
    if (!hasSupabase || !userId) return;
    let live = true;
    void (async () => {
      try {
        const db = await getSupabase();
        const account = await fetchOrganizerAccount(db, userId);
        if (!live) return;
        setOrganizer(account);
        if (!account) return;
        if (draftId && draft.eventId !== draftId) {
          const found = await fetchDraft(db, draftId, account.upiId, account.bank);
          if (!live) return;
          if (found) updateDraft(() => found);
          else toast("That draft is not available any more");
        } else if (!draft.upiId && !bankStarted(draft.bank)) {
          updateDraft((d) => ({ ...d, upiId: account.upiId, bank: account.bank }));
        }
      } catch {
        if (live)
          setSaveError("We could not load your account. Check your connection and refresh.");
      } finally {
        if (live) setOpened(true);
      }
    })();
    return () => {
      live = false;
    };
    // Runs once per login: the draft is read from the store at that moment on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, draftId]);

  // The pin message goes away as soon as a pin is placed, without waiting for the next tap on Next.
  const errors: Errors = { ...found };
  if (draft.venueLat !== null && draft.venueLng !== null) delete errors.venuePin;
  const ready = hydrated && opened && organizer !== undefined;
  const step = Math.min(Math.max(draft.step, 1), labels.length);

  const go = (next: number) => {
    setErrors({});
    updateDraft((d) => ({ ...d, step: next }));
    window.scrollTo(0, 0);
  };

  async function next() {
    setChecking(true);
    // The rules load on the first tap, so they stay out of the first page load.
    const { checkStep } = await import("@/lib/validation/event");
    const found = checkStep(step, draft);
    if (Object.keys(found).length > 0) {
      setChecking(false);
      setErrors(found);
      return;
    }
    if (hasSupabase && organizer) {
      // EVT-1: the draft is saved to the account on every step.
      setSaved(false);
      setSaveError("");
      const result = await saveDraft(await getSupabase(), draft, organizer.id);
      setChecking(false);
      if (!result.ok) {
        setSaveError(result.message);
        return;
      }
      setSaved(true);
      updateDraft((d) => ({ ...d, eventId: result.data }));
    } else {
      setChecking(false);
    }
    go(step + 1);
  }

  async function publish() {
    if (publishIssues(draft).length > 0) return;
    if (!hasSupabase || !organizer) {
      resetDraft();
      toast("Preview: the event would be published now");
      router.push("/organizer");
      return;
    }
    setChecking(true);
    setSaveError("");
    const result = await publishDraft(await getSupabase(), draft, organizer);
    setChecking(false);
    if (!result.ok) {
      setSaveError(result.message);
      return;
    }
    resetDraft();
    toast("Event published");
    router.push(`/organizer/events/${result.data}`);
  }

  const last = step === labels.length;

  if (hasSupabase && session && organizer === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="New event" backHref="/organizer" />
        <EmptyState
          title="Your organizer account is not approved yet"
          action={
            <Link href="/organizer" className={buttonClass({ variant: "secondary" })}>
              Back to organizer home
            </Link>
          }
        >
          You can create events once the Battlekrew team approves your organizer account.
        </EmptyState>
      </div>
    );
  }
  if (hasSupabase && !ready) return <PageSkeleton />;

  return (
    <div className="flex flex-col gap-4 pb-24">
      <PageHeader title="New event" backHref="/organizer" />
      <WizardSteps labels={labels} current={step} />
      <div className="flex items-center justify-between">
        <h2 className="display-name text-xl">
          Step {step}: {labels[step - 1]}
        </h2>
        <p className="text-muted flex items-center gap-1 text-xs" aria-live="polite">
          <Check aria-hidden className="size-3.5" />
          {hasSupabase
            ? saved || draft.eventId
              ? "Saved to your account"
              : "Saved on Next"
            : "Draft saved"}
        </p>
      </div>

      {saveError && (
        <p role="alert" className="text-danger text-[13px]">
          {saveError}
        </p>
      )}
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="text-danger text-[13px]">
          Fix the fields marked below, then tap Next.
        </p>
      )}

      {step === 1 && <StepDetails draft={draft} errors={errors} />}
      {step === 2 && <StepCategories draft={draft} errors={errors} />}
      {step === 3 && <StepFormat draft={draft} errors={errors} />}
      {step === 4 && <StepJudges draft={draft} errors={errors} />}
      {step === 5 && <StepPublish draft={draft} />}

      <div className="bg-background/95 fixed inset-x-0 bottom-0 z-20 border-t px-4.5 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur">
        <div className="mx-auto flex max-w-3xl gap-2.5">
          {step > 1 && (
            <Button variant="secondary" onClick={() => go(step - 1)} className="flex-1">
              Back
            </Button>
          )}
          {last ? (
            <Button
              className="flex-[2]"
              disabled={!ready || checking || publishIssues(draft).length > 0}
              onClick={() => void publish()}
            >
              Publish event
            </Button>
          ) : (
            <Button className="flex-[2]" disabled={!ready || checking} onClick={() => void next()}>
              {checking ? "Saving…" : "Next"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

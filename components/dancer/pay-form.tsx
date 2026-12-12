"use client";

import { Clock, Copy, ImagePlus, Smartphone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QrCode } from "@/components/stage/qr-code";
import { Button, buttonClass } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { compressImage } from "@/lib/image/compress";
import { formatPrice } from "@/lib/format";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { sendProof, useEntry, usePaymentDetails } from "@/lib/data/registrations";
import { describeRegistration } from "@/lib/mock/registrations";
import { hasSupabase } from "@/lib/supabase/env";
import { upiLink } from "@/lib/payments/upi";
import { digitsOnly, formatUtr, isUtr, utrHint } from "@/lib/validation/registration";
import { cn } from "@/lib/utils";
import { ActionBar } from "./action-bar";
import { Steps } from "./steps";

type Shot = { url: string; kb: number } | { sample: true };

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast("Could not copy. Select the text and copy it.");
  }
}

function CopyRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex min-h-13 items-center gap-3 py-1">
      <div className="min-w-0 flex-1">
        <p className="text-muted text-xs">{label}</p>
        <p className={cn("font-semibold break-all", mono && "font-mono text-sm")}>{value}</p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        aria-label={`Copy ${label}`}
        onClick={() => copy(value, `${label} copied`)}
      >
        <Copy aria-hidden className="size-4" />
        Copy
      </Button>
    </div>
  );
}

/** REG-1 and PAY-1: pay by UPI or bank transfer, then upload the screenshot with the UTR. */
export function PayForm({ id }: { id: string }) {
  const router = useRouter();
  const catalogue = useCatalogue();
  const { ready: entriesReady, registration } = useEntry(id);
  const described = registration && describeRegistration(registration, catalogue);
  const details = usePaymentDetails(described?.category.id, described?.category.pricePaise ?? 0);
  const [method, setMethod] = useState<"upi" | "bank">("upi");
  const [shot, setShot] = useState<Shot | null>(null);
  const [utr, setUtr] = useState("");
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState("");
  const urlRef = useRef<string | null>(null);
  const blobRef = useRef<Blob | null>(null);

  // Free the preview image when the screen closes.
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  if (!entriesReady || !catalogue.ready) return <PageSkeleton />;
  if (!registration || !described) {
    return (
      <EmptyState
        title="Registration not found"
        action={
          <Link href="/dancer/tickets" className={buttonClass({ variant: "secondary" })}>
            See my tickets
          </Link>
        }
      >
        We could not find this registration on this phone.
      </EmptyState>
    );
  }
  if (registration.status === "pending_review" || registration.status === "approved") {
    return (
      <EmptyState
        title="Payment already sent"
        action={
          <Link href={`/dancer/entries/${id}`} className={buttonClass()}>
            See the status
          </Link>
        }
      >
        The organizer has this payment.
      </EmptyState>
    );
  }

  if (details === undefined) return <PageSkeleton />;
  if (details === null || (!details.upiId && !details.bank)) {
    return (
      <EmptyState
        title="Payment details are not ready"
        action={
          <Link href="/dancer/tickets" className={buttonClass({ variant: "secondary" })}>
            See my tickets
          </Link>
        }
      >
        The organizer has not added their payment details yet. Check back soon, or message them.
      </EmptyState>
    );
  }
  const paymentDetails = details;
  const bank = details.bank;
  // An organizer may take UPI only, bank transfer only, or both. The tabs show only when both exist.
  const hasUpi = Boolean(details.upiId);
  const active: "upi" | "bank" = !hasUpi ? "bank" : !bank ? "upi" : method;
  const { category, event } = described;
  const amount = category.pricePaise;
  const ready = Boolean(shot) && isUtr(utr);
  const hint = utrHint(utr);

  async function pick(file: File | undefined) {
    if (!file) return;
    setFileError("");
    if (!file.type.startsWith("image/")) {
      setFileError("Choose a screenshot (PNG or JPG) from your UPI app.");
      return;
    }
    try {
      const blob = await compressImage(file);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      blobRef.current = blob;
      setShot({ url: urlRef.current, kb: Math.max(1, Math.round(blob.size / 1024)) });
    } catch {
      setFileError("We could not read this image. Try another screenshot.");
    }
  }

  async function submit() {
    if (!ready || busy) return;
    setBusy(true);
    setSendError("");
    const sent = await sendProof(id, digitsOnly(utr), blobRef.current);
    if (!sent.ok) {
      setBusy(false);
      setSendError(sent.message);
      return;
    }
    router.push(`/dancer/entries/${id}`);
  }

  const link = upiLink({
    upiId: paymentDetails.upiId,
    payee: paymentDetails.payee,
    amountPaise: amount,
    note: registration.entryNo ? `BK${registration.entryNo}` : registration.id.toUpperCase(),
  });

  return (
    <div className="flex flex-col gap-3.5">
      <Steps current={2} />

      {registration.status === "rejected" && (
        <p role="alert" className="rounded-card border-danger text-danger border p-3 text-[13px]">
          {registration.rejectReason ?? "The organizer could not match this payment."} Upload a new
          screenshot and UTR below.
        </p>
      )}

      {bank && hasUpi && (
        <div
          role="tablist"
          aria-label="Payment method"
          className="bg-surface-raised flex gap-1 rounded-full border p-1"
        >
          {(["upi", "bank"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={method === key}
              onClick={() => setMethod(key)}
              className={cn(
                "h-11 flex-1 rounded-full text-[13px] font-semibold",
                method === key ? "bg-primary text-primary-foreground" : "text-muted",
              )}
            >
              {key === "upi" ? "UPI" : "Bank transfer"}
            </button>
          ))}
        </div>
      )}

      {active === "upi" || !bank ? (
        <div className="flex flex-col gap-3">
          <div className="rounded-card bg-surface flex items-center gap-4 border p-3.5">
            <QrCode
              value={link}
              label={`UPI QR code to pay ${formatPrice(amount)} to ${paymentDetails.payee}`}
              className="w-28 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-muted text-xs">Pay with any UPI app</p>
              <p className="display-title text-4xl">{formatPrice(amount)}</p>
              <p className="truncate text-[13px]">{paymentDetails.payee}</p>
            </div>
          </div>
          <a href={link} className={cn(buttonClass({ block: true }), "sm:hidden")}>
            <Smartphone aria-hidden className="size-4.5" />
            Open my UPI app
          </a>
          <div className="rounded-card bg-surface border px-3.5 py-1.5">
            <CopyRow label="UPI ID" value={paymentDetails.upiId} mono />
          </div>
        </div>
      ) : (
        <dl className="rounded-card bg-surface divide-y border px-3.5">
          <CopyRow label="Account name" value={bank.accountName} />
          <CopyRow label="Account number" value={bank.accountNumber} mono />
          <CopyRow label="IFSC" value={bank.ifsc} mono />
          {bank.bank && (
            <div className="py-3">
              <dt className="text-muted text-xs">Bank</dt>
              <dd className="font-semibold">{bank.bank}</dd>
            </div>
          )}
          <div className="py-3">
            <dt className="text-muted text-xs">Amount to send</dt>
            <dd className="display-name text-2xl">{formatPrice(amount)}</dd>
          </div>
        </dl>
      )}

      <div>
        <h2 className="display-name mb-2 text-lg">Then upload proof</h2>
        <input
          id="proof"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(change) => pick(change.target.files?.[0])}
        />
        {shot ? (
          <div className="rounded-card bg-surface flex items-center gap-3 border p-3">
            {"url" in shot ? (
              <Image
                unoptimized
                src={shot.url}
                alt="Your payment screenshot"
                width={56}
                height={56}
                className="size-14 rounded-xl object-cover"
              />
            ) : (
              <span className="bg-paper text-ink grid size-14 place-items-center rounded-xl text-xs font-bold">
                Sample
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Screenshot added</p>
              <p className="text-muted text-xs">
                {"url" in shot ? `Shrunk to ${shot.kb} KB` : "Preview only: no real image"}
              </p>
            </div>
            <label
              htmlFor="proof"
              className={cn(buttonClass({ variant: "secondary", size: "sm" }), "cursor-pointer")}
            >
              Change
            </label>
          </div>
        ) : (
          <>
            <label
              htmlFor="proof"
              className="rounded-card bg-surface text-muted flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 border-[1.5px] border-dashed p-4 text-center text-[13px]"
            >
              <ImagePlus aria-hidden className="size-6" />
              <span className="text-foreground font-semibold">Upload payment screenshot</span>
              PNG or JPG from your UPI app
            </label>
            {!hasSupabase && (
              <button
                type="button"
                onClick={() => setShot({ sample: true })}
                className="text-accent mt-1 min-h-11 text-[13px] font-semibold"
              >
                Use a sample screenshot (preview only)
              </button>
            )}
          </>
        )}
        {fileError && (
          <p role="alert" className="text-danger mt-1 text-xs">
            {fileError}
          </p>
        )}
      </div>

      <div>
        <Field
          label="UTR / UPI reference number"
          inputMode="numeric"
          autoComplete="off"
          placeholder="12 digits"
          className="font-mono"
          value={utr}
          onChange={(change) => setUtr(formatUtr(change.target.value))}
          aria-describedby="utr-hint"
        />
        <p id="utr-hint" className="text-muted mt-1.5 text-xs">
          {hint || "Find it in your UPI app under the payment details."}
        </p>
      </div>

      <p className="text-muted flex gap-2 text-xs">
        <Clock aria-hidden className="size-4 shrink-0" />
        There is no payment gateway. The organizer matches your UTR with their bank and approves it,
        usually within a few hours.
      </p>

      <ActionBar className="flex-col items-stretch gap-1">
        <p aria-live="polite" className="text-muted text-center text-xs">
          {ready
            ? `${category.name} · ${event.shortName}`
            : "Add the screenshot and the 12-digit UTR to continue."}
        </p>
        {sendError && (
          <p role="alert" className="text-danger text-center text-xs">
            {sendError}
          </p>
        )}
        <Button disabled={!ready || busy} onClick={submit} block>
          {busy ? "Sending…" : "Submit for approval"}
        </Button>
      </ActionBar>
    </div>
  );
}

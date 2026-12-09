"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { paymentProofUrlAction } from "@/app/organizer/events/[eventId]/payments/actions";
import { formatDayMonth, formatPrice, formatTime } from "@/lib/format";
import { paymentDetails } from "@/lib/mock/registrations";
import { groupUtr, type PaymentItem } from "@/lib/payments/review";

/**
 * Stands in for the dancer's screenshot until real uploads exist (step 4). It is light with dark
 * ink on purpose: that is how a UPI app looks, and it is what the approver compares against.
 */
export function PaymentReceipt({ item }: { item: PaymentItem }) {
  if (item.proofPath) return <ProofImage item={item} path={item.proofPath} />;
  const to = paymentDetails.payee;
  return (
    <figure
      aria-label={`Payment screenshot, ${formatPrice(item.paidPaise)}`}
      className="bg-paper text-ink mx-auto flex w-full max-w-72 flex-col items-center gap-1 rounded-2xl px-4 py-4 text-center"
    >
      <span className="bg-success text-success-foreground grid size-8 place-items-center rounded-full">
        <Check aria-hidden className="size-4.5" />
      </span>
      <figcaption className="text-xs font-semibold">Payment successful</figcaption>
      <p className="display-title text-3xl">{formatPrice(item.paidPaise)}</p>
      <dl className="mt-1.5 grid w-full grid-cols-2 gap-x-3 gap-y-1.5 text-left text-[11px]">
        {(
          [
            ["To", to],
            ["UPI ID", paymentDetails.upiId],
            ["UTR", groupUtr(item.utr)],
            ["Date", `${formatDayMonth(item.submittedAt)}, ${formatTime(item.submittedAt)}`],
          ] as const
        ).map(([term, value]) => (
          <div key={term} className="min-w-0">
            <dt className="opacity-60">{term}</dt>
            <dd className="font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-[10px] opacity-60">Preview only: a sample, not a real image</p>
    </figure>
  );
}

/** The dancer's real screenshot, through a link that stops working after 5 minutes. */
function ProofImage({ item, path }: { item: PaymentItem; path: string }) {
  const [shot, setShot] = useState<{ path: string; url?: string; failed?: boolean }>({ path });

  useEffect(() => {
    let stale = false;
    void paymentProofUrlAction({ proofPath: path }).then((result) => {
      if (!stale) setShot(result.ok ? { path, url: result.data.url } : { path, failed: true });
    });
    return () => {
      stale = true;
    };
  }, [path]);

  const current = shot.path === path ? shot : { path };
  return (
    <figure
      aria-label={`Payment screenshot, ${formatPrice(item.paidPaise)}`}
      className="bg-surface mx-auto flex min-h-48 w-full max-w-72 items-center justify-center overflow-hidden rounded-2xl border"
    >
      {current.url ? (
        <Image
          unoptimized
          src={current.url}
          alt={`Payment screenshot from ${item.name}`}
          width={600}
          height={900}
          className="h-auto max-h-[28rem] w-full object-contain"
        />
      ) : (
        <p
          role={current.failed ? "alert" : "status"}
          className="text-muted p-4 text-center text-[13px]"
        >
          {current.failed
            ? "We could not open this screenshot. Refresh the page to try again."
            : "Opening the screenshot…"}
        </p>
      )}
    </figure>
  );
}

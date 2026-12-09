import { AlertTriangle, Check } from "lucide-react";
import { formatDayMonth, formatPrice, formatTime } from "@/lib/format";
import { groupUtr, type Checks, type PaymentItem } from "@/lib/payments/review";
import { cn } from "@/lib/utils";

function Row({
  label,
  ok,
  verdict,
  children,
  note,
}: {
  label: string;
  ok: boolean;
  verdict: string;
  children: React.ReactNode;
  note?: string;
}) {
  return (
    <div className={cn("rounded-control bg-surface border p-3", !ok && "border-warning")}>
      <p className="text-muted flex items-center justify-between text-[11px] font-bold tracking-wider">
        {label}
        <span className={cn("flex items-center gap-1", ok ? "text-success" : "text-warning")}>
          {ok ? (
            <Check aria-hidden className="size-3.5" />
          ) : (
            <AlertTriangle aria-hidden className="size-3.5" />
          )}
          {verdict}
        </span>
      </p>
      <p className="mt-1 text-[15px] font-bold">{children}</p>
      {note && <p className="text-warning mt-1 text-xs">{note}</p>}
    </div>
  );
}

/** PAY-2: the three things to check before approving. */
export function PaymentChecks({ item, checks }: { item: PaymentItem; checks: Checks }) {
  return (
    <div className="flex flex-col gap-2">
      <Row
        label="AMOUNT"
        ok={checks.amount === "match"}
        verdict={checks.amount === "match" ? "Match" : "Mismatch"}
        note={
          checks.amount === "mismatch"
            ? `They paid ${formatPrice(item.paidPaise)}. The fee is ${formatPrice(item.expectedPaise)}.`
            : undefined
        }
      >
        {formatPrice(item.paidPaise)} of {formatPrice(item.expectedPaise)}
      </Row>
      <Row
        label="UTR"
        ok={!checks.duplicate}
        verdict={checks.duplicate ? "Check" : "Unique"}
        note={
          checks.duplicate
            ? `Also used by entry #${checks.duplicate.entryId.slice(3)} (${checks.duplicate.name})`
            : undefined
        }
      >
        <span className="font-mono">{groupUtr(item.utr)}</span>
      </Row>
      <Row label="SUBMITTED" ok verdict="Before deadline">
        {formatDayMonth(item.submittedAt)} · {formatTime(item.submittedAt)}
      </Row>
    </div>
  );
}

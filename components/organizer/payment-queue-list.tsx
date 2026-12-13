import { AlertTriangle } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { formatPrice, formatTime } from "@/lib/format";
import { useCatalogue } from "@/lib/data/catalogue-store";
import {
  categoryIdsOfPayment,
  reviewChecks,
  type KnownUtr,
  type PaymentItem,
} from "@/lib/payments/review";
import { cn } from "@/lib/utils";

/** The people waiting for an answer, newest first. */
export function PaymentQueueList({
  items,
  known,
  selectedId,
  onSelect,
}: {
  items: readonly PaymentItem[];
  known: readonly KnownUtr[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  const { findCategory } = useCatalogue();
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item) => {
        const flagged = reviewChecks(item, known).flagged;
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={item.id === selectedId ? "true" : undefined}
              className={cn(
                "rounded-control flex min-h-14 w-full items-center gap-2.5 border px-2.5 text-left",
                item.id === selectedId ? "border-primary bg-primary-deep" : "bg-surface",
              )}
            >
              <Avatar name={item.name} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{item.name}</span>
                <span className="text-muted block truncate text-[11px]">
                  {categoryIdsOfPayment(item)
                    .map((id) => findCategory(id)?.name)
                    .filter(Boolean)
                    .join(" + ")}{" "}
                  · {formatTime(item.submittedAt)}
                </span>
              </span>
              {flagged && (
                <AlertTriangle aria-label="Needs a second look" className="text-warning size-4" />
              )}
              <span className="text-[13px] font-bold">{formatPrice(item.paidPaise)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

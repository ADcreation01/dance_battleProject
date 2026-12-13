"use client";

import { Check, ListFilter } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { UndoBar } from "@/components/ui/undo-bar";
import { formatPrice } from "@/lib/format";
import { useCatalogue } from "@/lib/data/catalogue-store";
import { usePaymentQueue } from "@/lib/data/payment-queue";
import { resetPayments } from "@/lib/mock/payments-store";
import { hasSupabase } from "@/lib/supabase/env";
import { categoryIdsOfPayment, cleanReason, reviewChecks } from "@/lib/payments/review";
import { PaymentDetail } from "./payment-detail";
import { PaymentQueueList } from "./payment-queue-list";

type Tab = "pending" | "flagged" | "done";

/**
 * PAY-2: work through the queue one payment at a time. Approve is one tap; reject needs a reason.
 * On a laptop A approves, R rejects and the arrow keys move.
 */
export function PaymentsQueue({ eventId }: { eventId: string }) {
  const queue = usePaymentQueue(eventId);
  const { pending, decided } = queue;
  const { findCategory } = useCatalogue();
  const [tab, setTab] = useState<Tab>("pending");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const [reason, setReason] = useState("");
  const [bar, setBar] = useState<{ id: string; message: string } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const deciding = useRef(false);

  // A payment already in the queue with the same UTR counts as a duplicate too.
  const known = [
    ...queue.known,
    ...pending.map((p) => ({ utr: p.utr, entryId: p.id, name: p.name })),
  ];
  const flagged = pending.filter((p) => reviewChecks(p, known).flagged);

  const q = query.trim().toLowerCase().replace(/\s+/g, "");
  const shown = (tab === "flagged" ? flagged : pending).filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.utr.includes(q),
  );
  const index = Math.max(
    0,
    shown.findIndex((p) => p.id === selectedId),
  );
  const selected = shown[index];

  async function decide(kind: "approve" | "reject") {
    if (!selected || deciding.current) return;
    const nextId = (shown[index + 1] ?? shown[index - 1])?.id;
    let clean: string | null = null;
    if (kind === "reject") {
      clean = cleanReason(reason);
      if (!clean) {
        toast("Pick a reason first");
        return;
      }
    }
    // The next payment is on screen right away; the answer is saved in the background.
    const target = selected;
    setSelectedId(nextId);
    setReason("");
    deciding.current = true;
    const failure =
      kind === "approve" ? await queue.approve(target.id) : await queue.reject(target.id, clean!);
    deciding.current = false;
    if (failure) {
      setSelectedId(target.id);
      toast(failure);
      return;
    }
    if (kind === "approve") {
      navigator.vibrate?.(15);
      setBar({ id: target.id, message: `Approved ${target.name}. Ticket issued.` });
    } else {
      setBar({ id: target.id, message: `Rejected ${target.name}. They can upload again.` });
    }
  }

  async function undo(id: string) {
    const failure = await queue.undo(id);
    if (failure) {
      toast(failure);
      return;
    }
    setTab("pending");
    setSelectedId(id);
  }

  // Registered again on every render, so the keys always act on the payment on screen.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const el = event.target instanceof Element ? event.target : null;
      if (
        el?.closest("input, textarea, select, [contenteditable]") ||
        event.metaKey ||
        event.ctrlKey
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "a") decide("approve");
      else if (key === "r") decide("reject");
      else if (key === "arrowdown") setSelectedId(shown[index + 1]?.id ?? selected?.id);
      else if (key === "arrowup") setSelectedId(shown[index - 1]?.id ?? selected?.id);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "pending", label: "Pending", count: pending.length },
    { key: "flagged", label: "Flagged", count: flagged.length },
    { key: "done", label: "Done", count: decided.length },
  ];

  const list = (
    <>
      <label className="sr-only" htmlFor="queue-search">
        Search name or UTR
      </label>
      <input
        id="queue-search"
        value={query}
        onChange={(change) => setQuery(change.target.value)}
        placeholder="Search name or UTR"
        inputMode="search"
        className="rounded-control bg-surface focus:border-primary mb-2 h-11 w-full border-[1.5px] px-3.5 text-base outline-none"
      />
      {shown.length ? (
        <PaymentQueueList
          items={shown}
          known={known}
          selectedId={selected?.id}
          onSelect={(id) => {
            setSelectedId(id);
            setReason("");
            setListOpen(false);
          }}
        />
      ) : (
        <p className="text-muted py-6 text-center text-[13px]">
          {q ? "Nobody matches this search." : "Nothing here."}
        </p>
      )}
    </>
  );

  if (!queue.ready) return <PageSkeleton />;
  if (queue.failed && pending.length === 0 && decided.length === 0) {
    return (
      <EmptyState title="We could not load payments">
        Check your connection and refresh. If it keeps happening, make sure you are logged in with
        the approver account.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="display-title page-title text-4xl">Payments</h1>
        {tab !== "done" && selected && (
          <div className="flex items-center gap-3">
            <p className="text-muted text-xs" aria-live="polite">
              {index + 1} of {shown.length}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              onClick={() => setListOpen(true)}
            >
              <ListFilter aria-hidden className="size-4" />
              Queue
            </Button>
          </div>
        )}
      </div>

      <div role="group" aria-label="Show" className="flex gap-2 overflow-x-auto">
        {tabs.map((t) => (
          <Chip key={t.key} selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label} {t.count}
          </Chip>
        ))}
      </div>

      {tab === "done" ? (
        decided.length ? (
          <ul className="flex flex-col gap-2">
            {decided.map(({ item, decision, reason: why }) => (
              <li
                key={item.id}
                className="rounded-control bg-surface flex items-center gap-3 border p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">
                    {item.name} · {formatPrice(item.paidPaise)}
                  </p>
                  <p className="text-muted truncate text-xs">
                    {categoryIdsOfPayment(item)
                      .map((id) => findCategory(id)?.name)
                      .filter(Boolean)
                      .join(" + ")}
                    {why ? ` · ${why}` : ""}
                  </p>
                </div>
                <Pill tone={decision === "approved" ? "success" : "danger"}>
                  {decision === "approved" ? "Approved" : "Rejected"}
                </Pill>
                <Button variant="secondary" size="sm" onClick={() => void undo(item.id)}>
                  Undo
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing decided yet">
            Approved and rejected payments show here.
          </EmptyState>
        )
      ) : selected ? (
        <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:items-start lg:gap-5">
          <div className="hidden lg:block">{list}</div>
          <div className="min-w-0">
            <PaymentDetail
              key={selected.id}
              item={selected}
              checks={reviewChecks(selected, known)}
              reason={reason}
              onReason={setReason}
              onApprove={() => decide("approve")}
              onReject={() => decide("reject")}
            />
            <p className="text-muted mt-3 hidden text-xs lg:block">
              Keys: A approve, R reject, ↑ ↓ move. Approving issues the QR ticket at once.
            </p>
          </div>
        </div>
      ) : (
        <EmptyState
          title="Queue clear"
          action={
            hasSupabase ? undefined : (
              <Button variant="secondary" size="sm" onClick={resetPayments}>
                <Check aria-hidden className="size-4" />
                Load sample payments again
              </Button>
            )
          }
        >
          {tab === "flagged" ? "No payment needs a second look." : "Every payment has an answer."}
        </EmptyState>
      )}

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="Payment queue">
        {list}
      </Sheet>

      {bar && (
        <UndoBar
          key={bar.id}
          placement="top"
          message={bar.message}
          onUndo={() => {
            void undo(bar.id);
            setBar(null);
          }}
          onDone={() => setBar(null)}
        />
      )}
    </div>
  );
}

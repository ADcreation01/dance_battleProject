"use client";

import { Landmark, Smartphone } from "lucide-react";
import { Field } from "@/components/ui/field";
import {
  bankStarted,
  isAccountNumber,
  isIfsc,
  isUpiId,
  priceToPaise,
  type EventDraft,
} from "@/lib/events/draft";
import { updateDraft } from "@/lib/events/draft-store";
import { formatPrice } from "@/lib/format";

/**
 * EVT-1, PAY-1: where dancers pay. A UPI ID, a bank account, or both; at least one is needed to
 * publish. The amount is each category's own price (step 2), shown here so the organizer can check
 * what dancers will be asked to pay.
 */
export function PaymentPanel({ draft }: { draft: EventDraft }) {
  const { bank } = draft;
  const setBank = (patch: Partial<typeof bank>) =>
    updateDraft((d) => ({ ...d, bank: { ...d.bank, ...patch } }));
  const started = bankStarted(bank);
  const upi = draft.upiId.trim();

  return (
    <section
      aria-label="Payment details"
      className="rounded-card bg-surface flex flex-col gap-3.5 border p-3.5"
    >
      <div>
        <h2 className="display-name text-xl">Where dancers pay you</h2>
        <p className="text-muted text-xs">
          Add your UPI ID, your bank account, or both. Dancers choose one on the pay screen, send
          the amount, and upload the screenshot with the UTR. You approve each payment.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <Smartphone aria-hidden className="text-accent size-4.5" />
          UPI
        </p>
        <Field
          label="UPI ID"
          autoCapitalize="none"
          autoComplete="off"
          placeholder="name@bank"
          value={draft.upiId}
          error={upi && !isUpiId(upi) ? "Enter a valid UPI ID, like name@bank." : undefined}
          onChange={(e) => updateDraft((d) => ({ ...d, upiId: e.target.value }))}
        />
      </div>

      <div className="flex flex-col gap-3 border-t pt-3.5">
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <Landmark aria-hidden className="text-accent size-4.5" />
          Bank transfer
        </p>
        <Field
          label="Account holder name"
          autoComplete="off"
          value={bank.accountName}
          error={started && !bank.accountName.trim() ? "Enter the account holder name." : undefined}
          onChange={(e) => setBank({ accountName: e.target.value })}
        />
        <Field
          label="Account number"
          inputMode="numeric"
          autoComplete="off"
          value={bank.accountNumber}
          error={
            started && !isAccountNumber(bank.accountNumber)
              ? "Enter the account number: 9 to 18 digits."
              : undefined
          }
          onChange={(e) => setBank({ accountNumber: e.target.value })}
        />
        <Field
          label="IFSC code"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={11}
          placeholder="HDFC0001234"
          value={bank.ifsc}
          error={
            started && !isIfsc(bank.ifsc) ? "Enter a valid IFSC code, like HDFC0001234." : undefined
          }
          onChange={(e) => setBank({ ifsc: e.target.value.toUpperCase() })}
        />
        <Field
          label="Bank name (optional)"
          autoComplete="off"
          value={bank.bankName}
          onChange={(e) => setBank({ bankName: e.target.value })}
        />
      </div>

      <div className="border-t pt-3.5">
        <p className="mb-1.5 text-[13px] font-semibold">Amount dancers will pay</p>
        {draft.categories.length === 0 && !draft.audience.on ? (
          <p className="text-muted text-xs">Add categories in step 2 to set the amounts.</p>
        ) : (
          <ul className="divide-y">
            {draft.categories.map((c) => (
              <li key={c.id} className="flex min-h-10 items-center gap-2 text-[13px]">
                <span className="flex-1">{c.name}</span>
                <span className="font-bold">
                  {c.priceRupees ? formatPrice(priceToPaise(c.priceRupees)) : "Free"}
                </span>
              </li>
            ))}
            {draft.audience.on && (
              <li className="flex min-h-10 items-center gap-2 text-[13px]">
                <span className="flex-1">Audience ticket</span>
                <span className="font-bold">
                  {draft.audience.priceRupees
                    ? formatPrice(priceToPaise(draft.audience.priceRupees))
                    : "Free"}
                </span>
              </li>
            )}
          </ul>
        )}
        <p className="text-muted mt-1.5 text-xs">
          Each category has its own price, so a dancer in two categories pays for each one.
        </p>
      </div>
    </section>
  );
}

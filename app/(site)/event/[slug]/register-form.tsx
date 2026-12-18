"use client";

import { Clock, Ticket, Trophy } from "lucide-react";
import Form from "next/form";
import { Button } from "@/components/ui/button";
import { groupByStyle } from "@/lib/events/styles";
import { formatPrice } from "@/lib/format";
import type { MockCategory } from "@/lib/mock/data";
import { cn } from "@/lib/utils";
import { actionLabel } from "./action-label";
import { usePicker } from "./picker";

/** Pick a category, then go to registration. Login is asked there, not before (PUB-2). */
export function RegisterForm({
  slug,
  categories,
  sticky = true,
}: {
  slug: string;
  categories: MockCategory[];
  /** Stays in view beside the details on a wide website page. */
  sticky?: boolean;
}) {
  const { picked, pick } = usePicker();
  const audience = categories.find((c) => c.id === picked)?.format === "audience";
  const onlyAudience = categories.every((c) => c.format === "audience");
  const hasBoth = categories.some((c) => c.format === "audience") && !onlyAudience;

  return (
    <Form
      action={`/dancer/register/${slug}`}
      id="register"
      className={cn(
        "bg-surface border-primary/40 relative scroll-mt-28 overflow-hidden rounded-3xl border p-5 shadow-[0_24px_60px_-28px_rgb(0_0_0/0.8)]",
        sticky && "lg:sticky lg:top-24",
      )}
    >
      <span
        aria-hidden
        className="from-primary via-accent to-secondary absolute inset-x-0 top-0 h-1 bg-gradient-to-r"
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="display-name mb-1 text-2xl">
          {onlyAudience ? "Get your ticket" : audience ? "Get your ticket" : "Join this event"}
        </legend>
        <p className="text-muted mb-2 text-xs">
          {hasBoth
            ? "Compete as an artist, or just come and watch with an audience ticket."
            : onlyAudience
              ? "Come and watch. Pay by UPI and your QR ticket arrives once it is approved."
              : "Pick a category. You can add more on the next screen."}
        </p>
        {groupByStyle(categories).flatMap((group, _, groups) => [
          group.style || groups.length > 1 ? (
            <p
              key={`style-${group.style || "other"}`}
              className="text-accent mt-1 text-[11px] font-bold tracking-wider uppercase"
            >
              {group.style || "Other tickets"}
            </p>
          ) : null,
          ...group.categories.map((category) => {
            const isAudience = category.format === "audience";
            return (
              <label
                key={category.id}
                className="has-checked:border-primary has-checked:bg-primary-deep has-disabled:text-muted has-checked:shadow-[0_0_0_1px_var(--color-primary)] flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border px-4 transition-colors has-disabled:cursor-not-allowed"
              >
                <input
                  type="radio"
                  name="category"
                  value={category.id}
                  checked={picked === category.id}
                  onChange={() => pick(category.id)}
                  disabled={category.seatsLeft === 0}
                  className="accent-primary size-4"
                />
                {isAudience ? (
                  <Ticket aria-hidden className="text-accent size-4.5 shrink-0" />
                ) : (
                  <Trophy aria-hidden className="text-accent size-4.5 shrink-0" />
                )}
                <span className="flex-1 font-semibold">
                  {category.name}
                  {isAudience && (
                    <span className="text-muted block text-xs font-normal">Watch only</span>
                  )}
                </span>
                <span className="display-name text-base">
                  {category.seatsLeft === 0 ? "Full" : formatPrice(category.pricePaise)}
                </span>
              </label>
            );
          }),
        ])}
      </fieldset>
      <p className="text-muted my-3 flex gap-2 text-xs">
        <Clock aria-hidden className="size-4 shrink-0" />
        Pay the organizer by UPI, upload the screenshot and get your QR ticket once it is approved.
      </p>
      <Button type="submit" block className="h-14 rounded-full text-base">
        {actionLabel(audience)}
      </Button>
    </Form>
  );
}

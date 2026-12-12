import { Clock } from "lucide-react";
import Form from "next/form";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import type { MockCategory } from "@/lib/mock/data";
import { cn } from "@/lib/utils";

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
  const firstOpen = categories.find((c) => c.seatsLeft > 0)?.id;
  return (
    <Form
      action={`/dancer/register/${slug}`}
      id="register"
      className={cn(
        "bg-surface border-primary/40 scroll-mt-28 rounded-3xl border p-5",
        sticky && "lg:sticky lg:top-24",
      )}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="display-name mb-3 text-xl">Register</legend>
        {categories.map((category) => (
          <label
            key={category.id}
            className="has-checked:border-primary has-checked:bg-primary-deep has-disabled:text-muted flex min-h-14 items-center gap-3 rounded-2xl border px-4"
          >
            <input
              type="radio"
              name="category"
              value={category.id}
              defaultChecked={category.id === firstOpen}
              disabled={category.seatsLeft === 0}
              className="accent-primary size-4"
            />
            <span className="flex-1 font-semibold">{category.name}</span>
            <span className="display-name text-base">
              {category.seatsLeft === 0 ? "Full" : formatPrice(category.pricePaise)}
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-muted my-3 flex gap-2 text-xs">
        <Clock aria-hidden className="size-4 shrink-0" />
        Pay the organizer by UPI, upload the screenshot and get your QR ticket once it is approved.
      </p>
      <Button type="submit" block className="h-14 rounded-full text-base">
        Register now
      </Button>
    </Form>
  );
}

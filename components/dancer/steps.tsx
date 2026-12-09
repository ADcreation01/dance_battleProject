import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const labels = ["Details", "Pay", "Ticket"];

/** Where the dancer is in register, pay, ticket. */
export function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Steps" className="flex items-center gap-2">
      {labels.map((label, index) => {
        const step = index + 1;
        const done = step < current;
        return (
          <li
            key={label}
            aria-current={step === current ? "step" : undefined}
            className={cn("flex items-center gap-2 text-xs", step > current && "text-muted")}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full border text-[11px] font-bold",
                done && "bg-success text-success-foreground border-transparent",
                step === current && "bg-primary text-primary-foreground border-transparent",
              )}
            >
              {done ? <Check aria-hidden className="size-3.5" /> : step}
            </span>
            <span className={cn(step === current && "font-semibold")}>{label}</span>
            {step < labels.length && <span aria-hidden className="bg-border h-px w-5" />}
          </li>
        );
      })}
    </ol>
  );
}

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Where the organizer is in the 5-step wizard. Labels hide on a phone except the current one. */
export function WizardSteps({ labels, current }: { labels: readonly string[]; current: number }) {
  return (
    <ol aria-label="Steps" className="flex items-center gap-1.5">
      {labels.map((label, index) => {
        const step = index + 1;
        const done = step < current;
        return (
          <li
            key={label}
            aria-current={step === current ? "step" : undefined}
            className={cn("flex items-center gap-1.5 text-xs", step > current && "text-muted")}
          >
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-bold",
                done && "bg-success text-success-foreground border-transparent",
                step === current && "bg-primary text-primary-foreground border-transparent",
              )}
            >
              {done ? <Check aria-hidden className="size-3.5" /> : step}
            </span>
            <span className={cn(step === current ? "font-semibold" : "hidden sm:inline")}>
              {label}
            </span>
            {step < labels.length && <span aria-hidden className="bg-border h-px w-3 sm:w-5" />}
          </li>
        );
      })}
    </ol>
  );
}

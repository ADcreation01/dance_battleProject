import { Check, Crown, Lock, Zap } from "lucide-react";
import type { Flow, Stage } from "@/lib/mock/show";
import { cn } from "@/lib/utils";

const dots: Record<Stage["state"], { icon: typeof Check; className: string; spoken: string }> = {
  done: { icon: Check, className: "bg-success text-success-foreground", spoken: "Finished" },
  now: { icon: Zap, className: "bg-primary text-primary-foreground animate-pulse", spoken: "Now" },
  next: { icon: Lock, className: "bg-surface-raised text-muted border", spoken: "Coming up" },
};

/** One path from registration to champion (SHR-3). */
export function JourneyPath({ flow }: { flow: Flow }) {
  return (
    <ol className="flex flex-col">
      {flow.stages.map((stage) => {
        const { icon: Icon, className, spoken } = dots[stage.state];
        return (
          <li key={stage.label} className="relative flex gap-3 pb-5">
            <span
              aria-hidden
              className={cn(
                "absolute top-8 bottom-0 left-4 w-0.5 -translate-x-1/2",
                stage.state === "done" ? "bg-success" : "bg-border",
              )}
            />
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", className)}>
              <Icon aria-hidden className="size-4" />
              <span className="sr-only">{spoken}</span>
            </span>
            <div
              className={cn(
                "min-w-0 flex-1",
                stage.state === "now" && "rounded-card border-primary bg-surface border p-3",
              )}
            >
              <p className={cn("font-semibold", stage.state === "next" && "text-muted")}>
                {stage.label}
              </p>
              <p className="text-muted text-xs">{stage.note}</p>
            </div>
          </li>
        );
      })}
      <li className="flex gap-3">
        <span className="bg-gold text-gold-foreground grid size-8 shrink-0 place-items-center rounded-full">
          <Crown aria-hidden className="size-4" />
        </span>
        <div className="rounded-card border-gold/60 bg-surface min-w-0 flex-1 border p-3">
          <p className="display-name text-gold text-lg">
            {flow.champion.name ? `Champion: ${flow.champion.name}` : "Champion"}
          </p>
          <p className="text-muted text-xs">{flow.champion.note}</p>
        </div>
      </li>
    </ol>
  );
}

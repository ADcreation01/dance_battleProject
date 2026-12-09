"use client";

import { Bracket } from "@/components/stage/bracket";
import { JourneyPath } from "@/components/stage/journey-path";
import { Section } from "@/components/ui/section";
import { usePolled } from "@/lib/hooks/use-polled";
import type { Flow } from "@/lib/mock/show";

/** SHR-3: one path from registration to champion, refreshed every 5 seconds (SHR-6). */
export function FlowView({ categoryId, initial }: { categoryId: string; initial: Flow }) {
  const flow = usePolled<Flow>(`/api/flow/${categoryId}`, initial);
  return (
    <>
      <div className="mt-2">
        <JourneyPath flow={flow} />
      </div>
      {flow.rounds && (
        <Section title="Bracket" className="mt-4">
          <Bracket rounds={flow.rounds} />
          <p className="text-muted mt-1 text-xs">Numbers show rounds won.</p>
        </Section>
      )}
    </>
  );
}

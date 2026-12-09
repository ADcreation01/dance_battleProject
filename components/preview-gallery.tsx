"use client";

import { Mail } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { LiveBadge, Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { EmptyState, Skeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";

const styles = ["All", "Breaking", "Hip-hop", "Popping"];

/** The shared components in one place, for design review. */
export function ComponentGallery() {
  const [style, setStyle] = useState("All");
  const [open, setOpen] = useState(false);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="display-name text-lg">Components</h2>
      <Button onClick={() => toast("Saved")}>Primary button</Button>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open bottom sheet
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="danger">Reject</Button>
        <Button variant="success">Approve</Button>
      </div>
      <div className="flex gap-2 overflow-x-auto">
        {styles.map((name) => (
          <Chip key={name} selected={style === name} onClick={() => setStyle(name)}>
            {name}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <LiveBadge />
        <Pill tone="success" dot>
          Approved
        </Pill>
        <Pill tone="warning" dot>
          In review
        </Pill>
        <Pill tone="gold">Champion</Pill>
        <Avatar name="B-boy Raze" />
        <Avatar name="Nova" ring="b" />
        <Avatar name="Kid Flux" ring="gold" />
      </div>
      <Field label="Email" icon={<Mail aria-hidden className="size-5" />} type="email" />
      <Field label="UTR number" inputMode="numeric" error="UTR must be 12 digits." />
      <Skeleton className="h-16" />
      <div className="rounded-card border border-dashed">
        <EmptyState title="Queue clear">New payments appear here.</EmptyState>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Bottom sheet">
        <p className="text-muted mb-3">Closes with the button, a tap outside, or Escape.</p>
        <Button block onClick={() => setOpen(false)}>
          Done
        </Button>
      </Sheet>
    </section>
  );
}

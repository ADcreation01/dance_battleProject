"use client";

import { Button, buttonClass } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { WHATSAPP_NUMBER } from "@/lib/site";

export function WhatsAppButton() {
  if (!WHATSAPP_NUMBER) {
    return (
      <Button variant="secondary" onClick={() => toast("The WhatsApp number is not added yet")}>
        WhatsApp us
      </Button>
    );
  }
  return (
    <a
      href={`https://wa.me/${WHATSAPP_NUMBER}`}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClass({ variant: "secondary" })}
    >
      WhatsApp us
    </a>
  );
}

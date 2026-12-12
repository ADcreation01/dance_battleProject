"use client";

import { Button, buttonClass } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { WHATSAPP_NUMBER } from "@/lib/site";

export function WhatsAppButton() {
  if (!WHATSAPP_NUMBER) {
    return (
      <Button
        variant="secondary"
        className="h-14 px-7 text-base"
        onClick={() => toast("The WhatsApp number is not added yet")}
      >
        WhatsApp us
      </Button>
    );
  }
  return (
    <a
      href={`https://wa.me/${WHATSAPP_NUMBER}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`${buttonClass({ variant: "secondary" })} h-14 px-7 text-base`}
    >
      WhatsApp us
    </a>
  );
}

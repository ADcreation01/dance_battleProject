import type { Metadata } from "next";

/** WhatsApp number for organizers, digits with country code. Not known yet. */
export const WHATSAPP_NUMBER: string | null = null;

/** Title, description and preview image for links shared on WhatsApp and Instagram (PUB-5). */
export function shareMeta(title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: "Battlekrew",
      // The app icon until organizers upload posters.
      images: ["/icons/icon-512.png"],
    },
  };
}

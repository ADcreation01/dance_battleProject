import type { Metadata } from "next";
import { ArtistEditor } from "@/components/admin/artist-editor";

export const metadata: Metadata = { title: "Artist profile" };

/** A finished profile opens its public page; a new or unfinished one opens the form. */
export default function Page() {
  return <ArtistEditor mode="home" />;
}

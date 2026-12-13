import type { Metadata } from "next";
import { ArtistEditor } from "@/components/admin/artist-editor";

export const metadata: Metadata = { title: "Edit artist profile" };

export default function Page() {
  return <ArtistEditor mode="edit" />;
}

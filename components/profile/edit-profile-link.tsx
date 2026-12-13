"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useOwnHandle } from "@/lib/data/own-handle";

/** PRO-3: the owner of an artist page gets a way back to the editor. Nobody else sees it. */
export function EditProfileLink({ handle }: { handle: string }) {
  const own = useOwnHandle();
  if (!own || own !== handle) return null;
  return (
    <Link
      href="/artist/edit"
      className="bg-background/70 text-foreground flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold backdrop-blur"
    >
      <Pencil aria-hidden className="size-4" />
      Edit profile
    </Link>
  );
}

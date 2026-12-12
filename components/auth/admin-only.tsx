"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageSkeleton } from "@/components/ui/states";
import { isAdminOnly } from "@/lib/auth/access";
import { useSession } from "@/lib/auth/session";

/**
 * ADM-1: the super admin account has no audience, organizer or judge screens. Anywhere in the
 * logged-in shell outside /admin, it goes to the admin panel.
 */
export function AdminOnly({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const away = isAdminOnly(session) && !pathname.startsWith("/admin");
  useEffect(() => {
    if (away) router.replace("/admin");
  }, [away, router]);
  return away ? <PageSkeleton /> : children;
}

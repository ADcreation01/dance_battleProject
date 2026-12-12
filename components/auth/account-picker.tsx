"use client";

import { Check } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { safeNext } from "@/lib/auth/access";
import { signInAs, signOut, useSession } from "@/lib/auth/session";
import { previewAccounts } from "@/lib/mock/accounts";

/** Preview login: pick a sample account. Replaced by email code and Google in step 4. */
export function AccountPicker() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { session } = useSession();

  return (
    <div className="flex flex-col gap-2">
      {previewAccounts.map((account) => (
        <button
          key={account.id}
          type="button"
          onClick={() => {
            signInAs(account.id);
            router.push(safeNext(next));
          }}
          className="bg-surface-raised hover:border-primary/60 focus-visible:border-primary flex min-h-16 items-center gap-3 rounded-2xl border border-transparent px-4 py-2.5 text-left transition-colors"
        >
          <Avatar name={account.session.name} size="md" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{account.label}</span>
            <span className="text-muted block text-xs">{account.hint}</span>
          </span>
          {session?.userId === account.session.userId && (
            <Check aria-label="Logged in" className="text-success size-4.5" />
          )}
        </button>
      ))}
      {session && (
        <Button variant="secondary" className="h-14 rounded-full text-base" onClick={signOut}>
          Log out
        </Button>
      )}
    </div>
  );
}

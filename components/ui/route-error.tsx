"use client";

import { Button } from "./button";
import { EmptyState } from "./states";

/** Shared error.tsx screen. `retry` re-fetches and re-renders the part that failed. */
export default function RouteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert">
      <EmptyState title="Something broke" action={<Button onClick={retry}>Try again</Button>}>
        Check your connection and try again. If it keeps happening, close the app and reopen it.
      </EmptyState>
    </div>
  );
}

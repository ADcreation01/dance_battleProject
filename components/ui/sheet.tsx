"use client";

import { useEffect, useId, useRef } from "react";

/**
 * Bottom sheet on the native <dialog>, which handles focus, Escape and the backdrop without
 * adding a library.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // A click on the dialog itself, not its content, is a click on the backdrop.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="bg-surface text-foreground backdrop:bg-background/70 fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[85dvh] w-full max-w-md rounded-t-3xl border-t p-0"
    >
      <div className="px-4.5 pt-2.5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <div aria-hidden className="bg-border mx-auto mb-3.5 h-1 w-10 rounded-full" />
        <h2 id={titleId} className="display-name mb-2 text-xl">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

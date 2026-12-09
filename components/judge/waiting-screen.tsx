/** JDG-2: between battles the judge sees this, and nothing to tap. */
export function WaitingScreen({ next }: { next?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <span
        aria-hidden
        className="border-accent size-20 rounded-full border-4 border-dashed motion-safe:animate-spin motion-safe:[animation-duration:6s]"
      />
      <h2 className="display-title text-4xl">Waiting for the next battle</h2>
      <p className="text-muted max-w-64 text-[13px]">
        This screen changes by itself when the organizer starts the next round.
      </p>
      {next && <p className="text-xs font-semibold">Up next: {next}</p>}
    </div>
  );
}

/** JDG-2: the judge never navigates, so this shell has no menu, tabs or role pill. */
export default function JudgeLayout({ children }: { children: React.ReactNode }) {
  // The join screen, which has the app header, may fill a laptop. The voting screen never does.
  return (
    <div className="stage-glow">
      <div className="app-column mx-auto flex min-h-dvh w-full max-w-md flex-col wide:has-[[data-app-header]]:max-w-none">
        {children}
      </div>
    </div>
  );
}

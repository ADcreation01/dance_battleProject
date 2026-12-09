/** JDG-2: the judge never navigates, so this shell has no menu, tabs or role pill. */
export default function JudgeLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">{children}</div>;
}

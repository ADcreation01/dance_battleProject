import { Container } from "@/components/ui/section";

/** About, terms and privacy: plain headings and short paragraphs. */
export function InfoPage({
  title,
  draft,
  children,
}: {
  title: string;
  /** Wording the product owner has not approved yet. */
  draft?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Container className="max-w-2xl py-6">
      <h1 className="display-title slide-up text-5xl lg:text-7xl">{title}</h1>
      {draft && (
        <p className="rounded-card border-warning/60 text-warning mt-4 border p-4 text-[13px]">
          Draft for review. This is not the final wording.
        </p>
      )}
      <div className="[&_h2]:display-name bg-surface rounded-card mt-5 flex flex-col gap-3 border p-5 [&_h2]:mt-3 [&_h2]:text-xl">
        {children}
      </div>
    </Container>
  );
}

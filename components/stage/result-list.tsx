import Link from "next/link";
import type { ResultLine } from "@/lib/mock/people";
import { cn } from "@/lib/utils";

/** Placings on dancer and crew profiles. Titles are marked in gold. */
export function ResultList({ results }: { results: ResultLine[] }) {
  if (!results.length) {
    return <p className="text-muted">No results yet. They are added after each published event.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {results.map((result) => {
        const won = result.place === "1st";
        return (
          <li key={result.event}>
            <Link
              href={`/event/${result.slug}`}
              className={cn(
                "rounded-card bg-surface flex min-h-16 items-center gap-3 border p-3",
                won && "border-gold/50",
              )}
            >
              <span
                className={cn(
                  "display-name bg-surface-raised grid h-10 w-13 shrink-0 place-items-center rounded-lg text-base",
                  won && "bg-gold/15 text-gold",
                )}
              >
                {result.place}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{result.event}</span>
                <span className="text-muted block text-xs">{result.note}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

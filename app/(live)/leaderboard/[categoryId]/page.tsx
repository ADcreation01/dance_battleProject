import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryChips } from "@/components/layout/category-chips";
import { LiveTabs } from "@/components/layout/live-tabs";
import { Podium } from "@/components/stage/podium";
import { Avatar } from "@/components/ui/avatar";
import { getCatalogue, getCategoryBoard } from "@/lib/data/catalogue-server";
import { categories, findCategory, findEvent } from "@/lib/mock/data";
import { boards, type Board, type Standing } from "@/lib/mock/show";
import { hasSupabase } from "@/lib/supabase/env";
import { shareMeta } from "@/lib/site";

// Next needs a number written out here, so this repeats PUBLIC_REVALIDATE_SECONDS (5 seconds).
export const revalidate = 5;

export function generateStaticParams() {
  return hasSupabase ? [] : categories.map((category) => ({ categoryId: category.id }));
}

/** The category, its event and its sisters, from the database or the sample data. */
async function load(categoryId: string) {
  if (!hasSupabase) {
    const category = findCategory(categoryId);
    const event = category && findEvent(category.eventId);
    return category && event
      ? { category, event, siblings: undefined, board: boards[category.id] }
      : null;
  }
  const catalogue = await getCatalogue();
  const category = catalogue.categories.find((c) => c.id === categoryId);
  const event = category && catalogue.events.find((e) => e.id === category.eventId);
  if (!category || !event) return null;
  return {
    category,
    event,
    siblings: catalogue.categories.filter((c) => c.eventId === event.id),
    board: (await getCategoryBoard(categoryId)) ?? undefined,
  };
}

export async function generateMetadata({
  params,
}: PageProps<"/leaderboard/[categoryId]">): Promise<Metadata> {
  const found = await load((await params).categoryId);
  if (!found) return {};
  return shareMeta(`${found.category.name} ranks · ${found.event.name}`, "Ranking and top three.");
}

function Rank({ row, place, board }: { row: Standing; place: number; board: Board }) {
  const summary = (
    <span className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2">
      <span className="display-name text-muted w-5 text-base">{place}</span>
      <Avatar name={row.name} ring="none" size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{row.name}</span>
        {row.city && <span className="text-muted block text-xs">{row.city}</span>}
      </span>
      {board.publish !== "placements" && row.score !== undefined && (
        <span className="display-name text-xl">{row.score}</span>
      )}
    </span>
  );

  // Per-judge scores only when the organizer published full sheets (SHR-4).
  if (board.publish !== "full" || !row.judgeScores) return summary;
  return (
    <details>
      <summary className="cursor-pointer list-none">{summary}</summary>
      <dl className="bg-surface-raised flex justify-around px-3.5 py-2 text-center">
        {board.judges?.map((judge, index) => (
          <div key={judge}>
            <dt className="text-muted text-xs">{judge}</dt>
            <dd className="font-semibold">
              {Number.isNaN(row.judgeScores![index]) ? "–" : row.judgeScores![index]}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default async function LeaderboardPage({ params }: PageProps<"/leaderboard/[categoryId]">) {
  const found = await load((await params).categoryId);
  if (!found) notFound();
  const { category, event, siblings, board } = found;
  const showScores = board && board.publish !== "placements";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <LiveTabs eventId={event.id} categoryId={category.id} current="leaderboard" />
      <h1 className="display-title text-3xl">{category.name} ranks</h1>
      <p className="text-muted -mt-2 text-xs">
        {event.name}
        {board && ` · ${board.kind === "final" ? "Final placements" : "Ranking so far"}`}
        {board?.publish === "full" && " · tap a name for judge scores"}
      </p>
      <CategoryChips eventId={event.id} current={category.id} view="leaderboard" list={siblings} />

      {board ? (
        <>
          <div className="stage-glow pt-2">
            <Podium
              rows={showScores ? board.rows : board.rows.map(({ name, city }) => ({ name, city }))}
              unit={board.unit}
            />
          </div>
          <ol className="rounded-card bg-surface divide-y overflow-hidden border">
            {board.rows.map((row, index) =>
              // The podium already shows the top three, unless they have judge scores to open.
              index < 3 && board.publish !== "full" ? null : (
                <li key={row.name}>
                  <Rank row={row} place={row.place ?? index + 1} board={board} />
                </li>
              ),
            )}
          </ol>
        </>
      ) : (
        <p className="rounded-card bg-surface text-muted border px-4 py-8 text-center">
          No ranks yet. They appear after the first round is scored.
        </p>
      )}
    </div>
  );
}

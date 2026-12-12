"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { EventCard, PastEventCard } from "@/components/stage/event-card";
import { LiveCard } from "@/components/stage/live-card";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { filterEvents, type EventFilters } from "@/lib/events/filter";
import { formatMonth, monthKey } from "@/lib/format";
import { lowestPrice, type Catalogue } from "@/lib/data/catalogue";
import { formatLabels, type EventStatus, type Format } from "@/lib/mock/data";
import { cn } from "@/lib/utils";

export const tabs: { status: EventStatus; label: string }[] = [
  { status: "upcoming", label: "Upcoming" },
  { status: "live", label: "Live now" },
  { status: "past", label: "Past" },
];

type Choices = Omit<EventFilters, "status">;

const unique = (values: string[]) => [...new Set(values)].sort();

export function EventsView({
  status,
  events,
  categories,
  inApp = false,
}: Catalogue & { status: EventStatus; inApp?: boolean }) {
  const [choices, setChoices] = useState<Choices>({});
  const pathname = usePathname();
  const base = inApp ? "/dancer/events" : "/event";

  const inTab = events.filter((event) => event.status === status);
  const ids = new Set(inTab.map((event) => event.id));
  const months = unique(inTab.map((event) => monthKey(event.startsAt)));
  const filters = [
    { key: "city", label: "City", options: unique(inTab.map((e) => e.city)) },
    { key: "style", label: "Style", options: unique(inTab.flatMap((e) => e.styles)) },
    { key: "month", label: "Month", options: months },
    {
      key: "format",
      label: "Format",
      options: unique(
        categories
          .filter((c) => ids.has(c.eventId) && c.format !== "audience")
          .map((c) => c.format),
      ),
    },
  ] as const;

  const optionLabel = (key: keyof Choices, value: string) => {
    if (key === "month") return formatMonth(`${value}-15T00:00:00Z`);
    if (key === "format") return formatLabels[value as Format];
    return value;
  };

  const shown = filterEvents(events, categories, { status, ...choices });
  const filtered = Object.values(choices).some(Boolean);

  function showTab(next: EventStatus) {
    setChoices({});
    // Next.js keeps useSearchParams in step with this, without a reload.
    window.history.replaceState(
      null,
      "",
      next === "upcoming" ? pathname : `${pathname}?tab=${next}`,
    );
  }

  return (
    <>
      <div className="bg-surface-raised flex max-w-md gap-1 rounded-full border p-1">
        {tabs.map((tab) => (
          <button
            key={tab.status}
            type="button"
            aria-pressed={tab.status === status}
            onClick={() => showTab(tab.status)}
            className={cn(
              "h-11 flex-1 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors",
              tab.status === status ? "bg-primary text-primary-foreground" : "text-muted",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        className={cn(
          "bg-surface mt-3 grid grid-cols-2 gap-2.5 rounded-3xl border p-3",
          inApp ? "wide:grid-cols-4" : "lg:grid-cols-4",
        )}
      >
        {filters.map((filter) => (
          <SelectField
            key={filter.key}
            label={filter.label}
            value={choices[filter.key] ?? ""}
            onChange={(e) =>
              setChoices({ ...choices, [filter.key]: e.target.value || undefined } as Choices)
            }
          >
            <option value="">Any</option>
            {filter.options.map((value) => (
              <option key={value} value={value}>
                {optionLabel(filter.key, value)}
              </option>
            ))}
          </SelectField>
        ))}
      </div>

      <p role="status" className="text-muted mt-5 mb-3 text-[13px] font-medium">
        {shown.length === 1 ? "1 event" : `${shown.length} events`}
      </p>

      {shown.length ? (
        <ul
          className={cn(
            "grid gap-3",
            inApp
              ? "wide:grid-cols-2 wide:lg:grid-cols-3 wide:2xl:grid-cols-4"
              : "sm:grid-cols-2 lg:grid-cols-3",
          )}
        >
          {shown.map((event) => (
            <li key={event.id}>
              {status === "past" ? (
                <PastEventCard event={event} categories={categories} base={base} />
              ) : status === "live" ? (
                <LiveCard event={event} />
              ) : (
                <EventCard event={event} from={lowestPrice(categories, event.id)} base={base} />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="bg-surface flex flex-col items-center gap-3 rounded-3xl border px-4 py-10 text-center">
          <p className="text-muted">
            {filtered
              ? "No events match these filters."
              : status === "live"
                ? "Nothing is live right now. See what is coming up."
                : "No events here yet."}
          </p>
          {filtered && (
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full px-5"
              onClick={() => setChoices({})}
            >
              Clear filters
            </Button>
          )}
        </div>
      )}
    </>
  );
}

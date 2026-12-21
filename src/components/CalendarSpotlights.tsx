"use client";

import type { Listing } from "@/data/gaming-listings";

// "This week's spotlights": a short row of themed picks (new players,
// kids and families, LARP, big events) near the top of the calendar. Each
// tile shows how many are on in the next 7 days, the next few by name, and
// one button that opens the matching view below.

export type SpotlightNight = { listing: Listing; date: Date };

export type Spotlight = {
  key: string;
  title: string;
  blurb: string;
  nights: SpotlightNight[];
  action: string;
  onOpen: () => void;
};

const PREVIEW = 3;

function dayLabel(date: Date, now: Date): string {
  const days = Math.round(
    (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
      new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      86_400_000,
  );
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 7) return date.toLocaleDateString("en-US", { weekday: "short" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function CalendarSpotlights({ spotlights, now }: { spotlights: Spotlight[]; now: Date }) {
  const shown = spotlights.filter((s) => s.nights.length > 0);
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="spotlights-heading" className="mb-8">
      <h2
        id="spotlights-heading"
        className="font-display mb-3 text-xl tracking-[0.1em] text-paper uppercase sm:text-2xl"
      >
        Spotlights this week
      </h2>
      <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {shown.map((s) => (
          <li
            key={s.key}
            className="cut-corners flex w-[78%] shrink-0 snap-start flex-col border-2 border-ink bg-paper p-3 sm:p-4 shadow-[4px_4px_0_var(--pink)] sm:w-auto"
          >
            <h3 className="font-display text-lg leading-tight tracking-wide text-ink uppercase">{s.title}</h3>
            <p className="mt-0.5 font-mono text-[10px] font-bold tracking-widest text-pink uppercase">
              {s.nights.length} coming up
            </p>
            {/* Phones skip the blurb so the row stays short. */}
            <p className="mt-1 hidden text-xs text-ink/70 sm:block">{s.blurb}</p>
            <ul className="mt-2 flex-1 space-y-1">
              {s.nights.slice(0, PREVIEW).map(({ listing, date }, i) => (
                <li
                  key={`${listing.id}-${date.toDateString()}`}
                  className={`truncate text-sm leading-snug text-ink ${i >= 2 ? "hidden sm:block" : ""}`}
                >
                  <span className="font-mono text-[10px] font-bold tracking-wide text-ink/60 uppercase">
                    {dayLabel(date, now)}
                  </span>{" "}
                  {listing.name}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={s.onOpen}
              className="font-display mt-3 self-start border-2 border-ink px-3 py-1 text-sm tracking-widest text-ink uppercase hover:bg-ink hover:text-paper"
            >
              {s.action}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

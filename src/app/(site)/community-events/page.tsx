import type { Metadata } from "next";
import { connection } from "next/server";
import { EventCard } from "@/components/EventCard";
import { Stamp } from "@/components/Stamp";
import { COMMUNITY_EVENTS as EVENTS, type EventItem } from "@/lib/community-events";
import { datedEventIsCurrent } from "@/lib/eastern-day";

// The Eastern day is read on each request so a finished event drops off
// the morning after without a rebuild.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "CONington in the Community | CONington",
  description:
    "CONington Community keeps the tables open all year -- games at different spots around the region, so you don't have to wait for con weekend to play.",
};

// Alternating tilt so cards read like flyers pinned to a corkboard, not a
// uniform template grid. Kept modest (max ~2deg) and paired with a wide
// vertical gap below -- at the widest card (max-w-4xl, ~896px), a 2deg tilt
// pushes a corner about 896/2 * sin(2deg) =~ 16px past the untilted edge;
// worst-case adjacent corners (opposite tilt signs) sum to well under 30px,
// comfortably inside the 48px (gap-12) vertical gap so tilted cards never
// visually overlap, even at the widest supported viewport.
const TILTS = [-2, 1.5, -1.5, 2, -1.5];

// Group chronologically by month so the page stays scannable no matter how
// long this list grows -- a flat stack of cards doesn't scale.
function groupByMonth(events: EventItem[]) {
  const sorted = [...events].sort((a, b) =>
    a.sortDate.localeCompare(b.sortDate),
  );
  const groups: { label: string; events: EventItem[] }[] = [];
  for (const event of sorted) {
    const label = new Date(`${event.sortDate}T00:00:00`).toLocaleDateString(
      "en-US",
      { month: "long", year: "numeric" },
    );
    const group = groups.at(-1);
    if (group && group.label === label) {
      group.events.push(event);
    } else {
      groups.push({ label, events: [event] });
    }
  }
  return groups;
}

export default async function CommunityEventsPage() {
  await connection();
  const monthGroups = groupByMonth(EVENTS.filter((event) => datedEventIsCurrent(event.sortDate)));
  let tiltIndex = 0;

  return (
    <div className="flex-1 overflow-x-clip bg-ink">
    <div className="px-6 py-14 text-paper md:px-12 md:py-16">
      <div className="mx-auto max-w-4xl">
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="font-mono text-xs tracking-[0.35em] text-pink uppercase">
              Year-Round &middot; All Ages Welcome
            </p>
            {/* Exaggerated letter-spacing swing between lines -- tight then
                wide, like hand-set flyer type running out of room. */}
            <h1 className="font-display text-misprint relative z-10 mt-2 text-4xl text-paper uppercase md:text-6xl">
              <span className="block tracking-tight">CONington in</span>
              <span className="block tracking-[0.3em]">the Community</span>
            </h1>
          </div>
          <Stamp
            tone="ink"
            rotate={9}
            size={116}
            className="relative z-20 hidden shrink-0 sm:flex sm:-ml-10 sm:-mt-2"
          >
            Tables
            <br />
            Open
            <br />
            All Year
          </Stamp>
        </div>

        <div className="mt-6 border-t-4 border-paper pt-6">
          <p className="max-w-2xl text-paper/70">
            CONington Community keeps the tables open all year. It&rsquo;s
            the year-round extension of CONington &mdash; games at different
            spots around the region, so you don&rsquo;t have to wait for con
            weekend to play. Some events have limited seats and need an
            RSVP &mdash; details below.
          </p>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-4xl">
        {monthGroups.map((group) => (
          <div key={group.label} className="mb-8 last:mb-0">
            <div className="mb-6 flex items-center gap-4">
              <h2 className="font-display text-2xl tracking-[0.15em] text-pink uppercase md:text-3xl">
                {group.label}
              </h2>
              <div className="h-0.5 flex-1 bg-paper/20" />
            </div>
            <div className="flex flex-col gap-12">
              {group.events.map((event) => {
                const rotate = TILTS[tiltIndex % TILTS.length];
                tiltIndex += 1;
                return (
                  <EventCard
                    key={event.title}
                    rotate={rotate}
                    date={event.date}
                    time={event.time}
                    title={event.title}
                    location={event.location}
                    description={event.description}
                    rsvpEventKey={event.rsvpEventKey}
                    externalRegister={event.externalRegister}
                    tableSignup={event.tableSignup}
                    image={event.image}
                    flyer={event.flyer}
                    venueLogo={event.venueLogo}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
    </div>
  );
}

import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { COVERED_AREAS } from "@/lib/covered-areas";
import { connection } from "next/server";
import { GamingSearchExperience } from "@/components/GamingSearchExperience";
import { Stamp } from "@/components/Stamp";
import { CalendarAppSetup } from "@/components/CalendarAppSetup";
import { CALENDAR_APP } from "@/lib/gaming-calendar-app";
import { SuggestListingForm } from "@/components/SuggestListingForm";
import { ClaimListingForm } from "@/components/ClaimListingForm";
import { PromoteEventForm } from "@/components/PromoteEventForm";
import { LISTINGS } from "@/data/gaming-listings";
import { getCalendarListings } from "@/lib/calendar-listings";
import { parseCalendarParams } from "@/lib/calendar-url";
import { datedEventIsCurrent, easternCalendarDay } from "@/lib/eastern-day";

// Full page loads, so the calendar opens with these filters already on.
const QUICK_LINKS = [
  { label: "On tonight", href: "/gaming-calendar?tonight=1#calendar", primary: true },
  { label: "New players welcome", href: "/gaming-calendar?new=1#calendar" },
  { label: "Map", href: "/gaming-calendar?view=map#calendar" },
  { label: "Add your game", href: "#add-listing" },
];

export const metadata: Metadata = {
  title: "Gaming Calendar | CONington",
  description:
    "Real tabletop gaming conventions, store game nights, and community groups for Covington, Cincinnati, Columbus, Indianapolis, Louisville, Dayton, Lexington, Nashville, Little Rock, and Pittsburgh.",
  manifest: CALENDAR_APP.manifestUrl,
  appleWebApp: {
    capable: true,
    title: CALENDAR_APP.shortName,
    statusBarStyle: "black",
  },
  icons: {
    apple: `${CALENDAR_APP.iconDir}/apple-touch-icon.png`,
  },
};

export const viewport: Viewport = {
  themeColor: CALENDAR_APP.themeColor,
};

// Dated events are filtered on each request in America/New_York, so a
// finished show is gone the next morning without a rebuild. Scraped store
// nights still refresh from their own daily fetch cache.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function GamingCalendarPage({ searchParams }: PageProps<"/gaming-calendar">) {
  await connection();
  // Search and filters from a shared link, so it opens on the same view.
  const initial = parseCalendarParams(await searchParams);
  const listings = await getCalendarListings();
  const today = easternCalendarDay();

  const now = new Date();
  const lastUpdatedText = `Page last updated ${now.toLocaleString("en-US", {
    timeZone: "America/New_York",
    dateStyle: "long",
    timeStyle: "short",
  })} ET. Tabletop Cincy, Free Parking Bar, Woodburn Games, and Meetup group listings refresh automatically at least once a day.`;

  return (
    <div className="flex-1 bg-ink px-6 py-14 text-paper md:px-12 md:py-16">
      <div className="mx-auto max-w-5xl">
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="font-mono text-xs tracking-[0.35em] text-pink uppercase">
              The CONington Gaming Calendar
            </p>
            <h1 className="font-display text-misprint relative z-10 mt-3 text-5xl leading-[0.9] text-paper uppercase sm:text-6xl md:text-8xl">
              <span className="block tracking-tight">What&rsquo;s on tonight</span>
              <span className="block text-pink">near you</span>
            </h1>
          </div>
          {/* The stamp sets its own display, so the wrapper hides it on phones. */}
          <div className="hidden shrink-0 sm:block sm:-mt-2 sm:-ml-10">
            <Stamp
              tone="pink"
              rotate={9}
              size={116}
              className="relative z-20"
            >
              Free
              <br />
              Gaming
              <br />
              Guide
            </Stamp>
          </div>
        </div>

        <div className="mt-6 border-t-4 border-paper pt-6">
          <p className="max-w-2xl text-lg text-paper/80">
            Game nights, clubs, and conventions across ten cities. Every
            listing is checked by hand, and it&rsquo;s free to use.
          </p>
          <nav aria-label="Jump to" className="mt-5 flex flex-wrap gap-3">
            {QUICK_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className={
                  link.primary
                    ? "border-2 border-pink bg-pink px-3 py-1.5 font-display text-lg sm:px-4 sm:py-2 sm:text-xl tracking-[0.12em] text-ink uppercase hover:bg-paper hover:border-paper"
                    : "border-2 border-paper px-3 py-1.5 font-display text-lg sm:px-4 sm:py-2 sm:text-xl tracking-[0.12em] text-paper uppercase hover:border-pink hover:text-pink"
                }
              >
                {link.label}
              </a>
            ))}
          </nav>
          <p className="mt-6 max-w-3xl text-sm text-paper/60">
            <span className="font-mono text-xs tracking-[0.25em] text-paper/50 uppercase">City guides: </span>
            {COVERED_AREAS.map((area, i) => (
              <span key={area.slug}>
                {i > 0 && " / "}
                <Link
                  href={`/gaming-calendar/${area.slug}`}
                  className="font-bold text-pink underline decoration-pink/40 underline-offset-2 hover:decoration-pink"
                >
                  {area.city.split(",")[0]}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </div>

      <div id="calendar" className="mx-auto mt-8 max-w-5xl scroll-mt-6">
        <CalendarAppSetup />
        <GamingSearchExperience
          localListings={listings}
          nowIso={now.toISOString()}
          asOfDay={today}
          lastUpdatedText={lastUpdatedText}
          initial={initial}
        />
      </div>

      <div className="mx-auto mt-10 max-w-5xl border-t-4 border-paper pt-6">
        <p className="font-mono text-xs leading-relaxed text-paper/50">
          Most listings on this page are independently owned stores, groups,
          and venues that CONington does not run, sponsor, or control (events
          marked &ldquo;Hosted by CONington Community&rdquo; are the
          exception). CONington is not responsible for the accuracy of
          third-party event details, or for cancellations, changes, injuries,
          or anything else arising from a third-party event or venue.
          Information is provided as a courtesy and may be out of date --
          confirm directly with the host before attending.
        </p>
      </div>

      <div className="mx-auto mt-10 max-w-5xl border-t-4 border-paper pt-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div id="add-listing" className="scroll-mt-6">
            <h2 className="font-display text-2xl tracking-[0.15em] text-pink uppercase md:text-3xl">
              Add Your Store, Group, or Con
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-paper/70">
              Running a game night, club, or convention within about 50
              miles of Covington? Tell us about it below and we&rsquo;ll
              review and add it by hand -- that keeps the list accurate and
              spam-free.
            </p>
            <div className="mt-6 max-w-2xl">
              <SuggestListingForm />
            </div>

            <div id="fix-listing" className="mt-12 max-w-2xl scroll-mt-6">
              <h3 className="font-display text-xl tracking-[0.15em] text-pink uppercase md:text-2xl">
                Already listed? Fix or claim it
              </h3>
              <p className="mt-2 text-sm text-paper/70">
                Run one of these games, or spotted a change? Tell us and
                we&rsquo;ll update it. We check every change by hand before
                it goes on the calendar.
              </p>
              <div className="mt-4">
                <ClaimListingForm
                  listings={LISTINGS.filter(
                    (l) => !l.coningtonHosted && datedEventIsCurrent(l.endDate ?? l.date, today),
                  ).map((l) => ({
                    id: l.id,
                    name: l.name,
                    city: l.city,
                    schedule: l.schedule,
                  }))}
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl tracking-[0.15em] text-pink uppercase md:text-3xl">
              Promote or Spotlight Your Event
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-paper/70">
              Want extra visibility for your event, store, or Kickstarter
              &mdash; a feature, a shoutout, an ad? Submit this form to get
              in touch with CONington directly.
            </p>
            <div className="mt-6 max-w-2xl">
              <PromoteEventForm />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

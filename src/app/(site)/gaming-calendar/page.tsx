import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { COVERED_AREAS } from "@/lib/covered-areas";
import { connection } from "next/server";
import { cache } from "react";
import { GamingSearchExperience } from "@/components/GamingSearchExperience";
import { Stamp } from "@/components/Stamp";
import { CalendarAppSetup } from "@/components/CalendarAppSetup";
import { CalendarQuickLinks } from "@/components/CalendarQuickLinks";
import { CALENDAR_APP } from "@/lib/gaming-calendar-app";
import { SuggestListingForm } from "@/components/SuggestListingForm";
import { ClaimListingForm } from "@/components/ClaimListingForm";
import { PromoteEventForm } from "@/components/PromoteEventForm";
import { FormFold, OpenDetailsOnHash } from "@/components/FormFold";
import { LISTINGS } from "@/data/gaming-listings";
import { getCalendarListings } from "@/lib/calendar-listings";
import { parseCalendarParams } from "@/lib/calendar-url";
import { datedEventIsCurrent, easternCalendarDay } from "@/lib/eastern-day";

const BASE_METADATA: Metadata = {
  // Link previews must point at the real site, not a Vercel deployment URL.
  metadataBase: new URL("https://conington.org"),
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

// One listings fetch per request, shared by the metadata and the page.
const listingsForRequest = cache(getCalendarListings);

// A shared listing link (?listing=<id>) previews as that night's card.
export async function generateMetadata({ searchParams }: PageProps<"/gaming-calendar">): Promise<Metadata> {
  const { listing: id } = parseCalendarParams(await searchParams);
  const listing = id ? (await listingsForRequest()).find((l) => l.id === id) : undefined;
  if (!listing) return BASE_METADATA;
  const title = `${listing.name} | CONington Gaming Calendar`;
  const description = `${listing.schedule}. ${listing.venue ? `${listing.venue}, ` : ""}${listing.city}. On the free CONington Gaming Calendar.`;
  const image = { url: `/api/calendar-card?listing=${encodeURIComponent(listing.id)}`, width: 1200, height: 630, alt: listing.name };
  return {
    ...BASE_METADATA,
    title,
    description,
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export const viewport: Viewport = {
  themeColor: CALENDAR_APP.themeColor,
};

// Dated events are filtered on each request in America/New_York, so a
// finished show is gone the next morning without a rebuild. Scraped store
// nights still refresh from their own daily fetch cache.
export const dynamic = "force-dynamic";
export const revalidate = 0;

function CityGuides({ className = "" }: { className?: string }) {
  return (
    <p className={`max-w-3xl text-sm text-paper/60 ${className}`}>
      <span className="font-mono text-xs tracking-[0.25em] text-paper/50 uppercase">City guides: </span>
      {COVERED_AREAS.map((area, i) => (
        <span key={area.slug}>
          {i > 0 && " / "}
          <Link
            href={`/gaming-calendar/${area.slug}`}
            className="font-bold text-paper underline decoration-paper/40 underline-offset-2 hover:text-pink hover:decoration-pink"
          >
            {area.city.split(",")[0]}
          </Link>
        </span>
      ))}
    </p>
  );
}

export default async function GamingCalendarPage({ searchParams }: PageProps<"/gaming-calendar">) {
  await connection();
  // Search and filters from a shared link, so it opens on the same view.
  const initial = parseCalendarParams(await searchParams);
  const listings = await listingsForRequest();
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
              <span className="block tracking-tight">Find a game</span>
              {/* Pink on a pink shadow blurs on phones, so this line drops the shadow. */}
              <span className="block text-pink [text-shadow:none]">near you</span>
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

        <div className="mt-4 border-t-4 border-paper pt-4 sm:mt-6 sm:pt-6">
          <p className="max-w-2xl text-base text-paper/80 sm:text-lg">
            Game nights, clubs, and conventions in ten cities. Free, checked
            by hand, no sign-up.
          </p>
          <CalendarQuickLinks />
          {/* Phones get the calendar first; the city guides wait at the bottom. */}
          <CityGuides className="mt-6 hidden sm:block" />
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

      <div className="mx-auto mt-10 max-w-5xl sm:hidden">
        <CityGuides />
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

      {/* The forms stay folded so the page ends quickly. A link to one of
          them (like "Add your game") opens it. */}
      <OpenDetailsOnHash />
      <div className="mx-auto mt-10 flex max-w-5xl flex-col gap-4 border-t-4 border-paper pt-8">
        <FormFold
          id="add-listing"
          title="Add your store, group, or con"
          blurb="Running a game night, club, or convention near one of our cities? Tell us about it and we'll review and add it by hand. That keeps the list accurate and spam-free."
        >
          <SuggestListingForm />
        </FormFold>
        <FormFold
          id="fix-listing"
          title="Already listed? Fix or claim it"
          blurb="Run one of these games, or spotted a change? Tell us and we'll update it. We check every change by hand before it goes on the calendar."
        >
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
        </FormFold>
        <FormFold
          id="promote"
          title="Promote or spotlight your event"
          blurb="Want extra visibility for your event, store, or Kickstarter: a feature, a shoutout, an ad? Send this and you'll reach CONington directly."
        >
          <PromoteEventForm />
        </FormFold>
      </div>
    </div>
  );
}

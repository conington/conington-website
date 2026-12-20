import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { GamingSearchExperience } from "@/components/GamingSearchExperience";
import { Stamp } from "@/components/Stamp";
import { CalendarAppSetup } from "@/components/CalendarAppSetup";
import { CALENDAR_APP } from "@/lib/gaming-calendar-app";
import { SuggestListingForm } from "@/components/SuggestListingForm";
import { ClaimListingForm } from "@/components/ClaimListingForm";
import { LISTING_CHECKED } from "@/data/listing-checked";
import { PromoteEventForm } from "@/components/PromoteEventForm";
import { LISTINGS, type GameType, type Listing } from "@/data/gaming-listings";
import { getScrapedEvents } from "@/lib/scraped-events";
import { getMeetupFeedListings } from "@/lib/meetup-feeds";
import { parseCalendarParams } from "@/lib/calendar-url";
import { COMMUNITY_EVENTS, type EventItem } from "@/lib/community-events";
import { datedEventIsCurrent, easternCalendarDay } from "@/lib/eastern-day";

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

// Live-scraped and CONington community events only come with a free-text
// title -- no explicit game-type data. Guess from keywords in the title
// rather than leave everything unclassified; an unmatched title is left
// `undefined` (shows under every game-type filter) rather than guessed
// wrong.
function classifyGameTypes(title: string): GameType[] | undefined {
  const t = title.toLowerCase();
  const types = new Set<GameType>();
  if (/\b(d&d|dnd|dungeons|pathfinder|call of cthulhu|roleplay|rpg|adventurers league)\b/.test(t))
    types.add("ttrpg");
  if (/\b(magic|mtg|commander|sorcery|pok[eé]mon|yu-?gi-?oh|euchre|mahjong)\b/.test(t))
    types.add("card");
  if (/\b(board game|boardgame|eurogame|clocktower)\b/.test(t)) types.add("board");
  if (/\bcosplay\b/.test(t)) types.add("cosplay");
  return types.size > 0 ? Array.from(types) : undefined;
}

function scrapedEventToListing(event: Awaited<ReturnType<typeof getScrapedEvents>>[number]): Listing {
  const when = new Date(event.startDate);
  const schedule = when.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return {
    id: event.id,
    name: event.title,
    category: "store",
    city: event.city,
    venue: event.venueName,
    schedule,
    date: event.startDate,
    cost: event.cost,
    link: event.link,
    gameTypes: classifyGameTypes(event.title),
    lat: event.lat,
    lng: event.lng,
    live: true,
  };
}

// The community-events start time is free text ("6pm–8pm", "12–4pm", "6:00pm
// (doors open 5:45)") -- pull just the start time so it can drive an ISO
// date for day-matching and sorting.
function parseStartTime(time: string): { hour: number; minute: number } {
  const cleaned = time.split("(")[0].trim();
  const firstPart = cleaned.split(/[–-]/)[0].trim();
  const ampm = (firstPart.match(/am|pm/i) ?? cleaned.match(/am|pm/i))?.[0].toLowerCase();
  const numPart = firstPart.replace(/am|pm/i, "").trim();
  const [hourStr, minuteStr] = numPart.split(":");
  let hour = parseInt(hourStr, 10) || 0;
  const minute = minuteStr ? parseInt(minuteStr, 10) : 0;
  if (ampm === "pm" && hour !== 12) hour += 12;
  if (ampm === "am" && hour === 12) hour = 0;
  return { hour, minute };
}

function communityEventToListing(event: EventItem): Listing {
  const { hour, minute } = parseStartTime(event.time);
  const iso = `${event.sortDate}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;

  const parts = event.location.split(",").map((p) => p.trim());
  const venue = parts.length >= 3 ? parts.slice(0, -2).join(", ") : undefined;
  const city =
    event.city ?? (parts.length >= 3 ? parts.slice(-2).join(", ") : event.location);

  return {
    id: `conington-community-${event.sortDate}`,
    name: event.title,
    category: "community",
    city,
    venue,
    schedule: `${event.date}, ${event.time}`,
    date: iso,
    cost: event.cost ?? "Free",
    link: event.externalRegister?.href ?? "/community-events",
    coningtonHosted: event.coningtonHosted ?? !event.hostedBy,
    spotlight: event.spotlight,
    note:
      event.note ??
      (event.hostedBy
        ? `Hosted by ${event.hostedBy} -- CONington Community is participating`
        : "Hosted by CONington Community"),
    gameTypes: classifyGameTypes(event.title),
    lat: event.lat,
    lng: event.lng,
  };
}

export default async function GamingCalendarPage({ searchParams }: PageProps<"/gaming-calendar">) {
  await connection();
  // Search and filters from a shared link, so it opens on the same view.
  const initial = parseCalendarParams(await searchParams);
  const [scrapedEvents, meetup] = await Promise.all([
    getScrapedEvents(),
    getMeetupFeedListings(LISTINGS),
  ]);
  const today = easternCalendarDay();
  const listings = [
    ...COMMUNITY_EVENTS.map(communityEventToListing),
    ...scrapedEvents.map(scrapedEventToListing),
    ...meetup.listings.map((listing) => ({ ...listing, live: true })),
    // A group whose Meetup dates came through is shown by those dates
    // instead of a "check their calendar" link.
    ...LISTINGS.filter((listing) => !meetup.coveredIds.has(listing.id)).map((listing) => ({
      ...listing,
      checkedOn: LISTING_CHECKED[listing.id],
    })),
  ].filter((listing) => datedEventIsCurrent(listing.endDate ?? listing.date, today));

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
              Ohio &middot; Kentucky &middot; Indiana
            </p>
            <h1 className="font-display text-misprint relative z-10 mt-2 text-6xl text-paper uppercase md:text-8xl">
              <span className="block tracking-tight">Gaming</span>
              <span className="block text-4xl tracking-[0.3em] md:text-5xl">Calendar</span>
            </h1>
          </div>
          <Stamp
            tone="pink"
            rotate={9}
            size={116}
            className="relative z-20 hidden shrink-0 sm:flex sm:-ml-10 sm:-mt-2"
          >
            Find
            <br />
            A Table
            <br />
            Near You
          </Stamp>
        </div>

        <div className="mt-6 border-t-4 border-paper pt-6">
          <p className="max-w-2xl text-paper/70">
            Listings for{" "}
            <strong className="text-pink">Covington</strong>,{" "}
            <strong className="text-pink">Cincinnati</strong>,{" "}
            <strong className="text-pink">Columbus</strong>,{" "}
            <strong className="text-pink">Indianapolis</strong>,{" "}
            <strong className="text-pink">Louisville</strong>,{" "}
            <strong className="text-pink">Dayton</strong>,{" "}
            <strong className="text-pink">Lexington</strong>,{" "}
            <strong className="text-pink">Nashville</strong>,{" "}
            <strong className="text-pink">Little Rock</strong>, and{" "}
            <strong className="text-pink">Pittsburgh</strong> areas --
            conventions, game stores, and community groups.
          </p>
        </div>
      </div>

      <div className="mx-auto mt-8 max-w-5xl">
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

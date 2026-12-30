import { withHosts } from "@/lib/listing-host";
import { LISTINGS, type GameType, type Listing } from "@/data/gaming-listings";
import { LISTING_CHECKED } from "@/data/listing-checked";
import { getScrapedEvents } from "@/lib/scraped-events";
import { getMeetupFeedListings } from "@/lib/meetup-feeds";
import { expandApproved } from "@/lib/calendar-feeds";
import { getApprovedListings } from "@/lib/calendar-submissions";
import { COMMUNITY_EVENTS, type EventItem } from "@/lib/community-events";
import { datedEventIsCurrent, easternCalendarDay } from "@/lib/eastern-day";

// Everything the calendar shows: CONington's own events, live store and
// Meetup feeds, and the hand-written listings, with finished dated events
// dropped. Shared by the calendar and the city guide pages.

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
    host: event.source,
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
    host: event.hostedBy,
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

export async function getCalendarListings(): Promise<Listing[]> {
  const [scrapedEvents, meetup, approved] = await Promise.all([
    getScrapedEvents(),
    getMeetupFeedListings(LISTINGS),
    getApprovedListings().then(expandApproved),
  ]);
  const today = easternCalendarDay();
  const all = [
    ...COMMUNITY_EVENTS.map(communityEventToListing),
    ...scrapedEvents.map(scrapedEventToListing),
    ...meetup.listings.map((listing) => ({ ...listing, live: true })),
    // A group whose Meetup dates came through is shown by those dates
    // instead of a "check their calendar" link.
    ...LISTINGS.filter((listing) => !meetup.coveredIds.has(listing.id)).map((listing) => ({
      ...listing,
      checkedOn: LISTING_CHECKED[listing.id],
    })),
    // Sent in by hosts and approved from the submission email.
    ...approved,
  ].filter((listing) => datedEventIsCurrent(listing.endDate ?? listing.date, today));
  return withHosts(all, LISTINGS);
}

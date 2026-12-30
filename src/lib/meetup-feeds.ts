// Upcoming dates from public Meetup group calendars (each group's iCal feed
// at meetup.com/<group>/events/ical/, no login or API key). Only used for a
// group whose listing has no set day ("see Meetup for upcoming dates"), so
// thin cities get real dated events instead of a "check their calendar"
// link. Dates that a hand-written weekly or monthly listing of the same
// group already covers are skipped so the calendar never shows a night twice.

import { unstable_cache } from "next/cache";
import type { Listing } from "@/data/gaming-listings";
import { isBeginnerFriendly, isKidFriendly } from "@/lib/listing-tags";

// Parsed results are cached, including a failed fetch (as no events), so a
// slow or blocked Meetup costs one wait every few hours, not one per visit.
const REVALIDATE_SECONDS = 6 * 60 * 60;
const WINDOW_DAYS = 30;
const MAX_EVENTS_PER_GROUP = 10;
const FETCH_TIMEOUT_MS = 5000;

const MEETUP_GROUP_RE = /^https?:\/\/(?:www\.)?meetup\.com\/([^/?#]+)\/?(?:events\/?)?(?:[?#].*)?$/i;
const MEETUP_EVENT_RE = /meetup\.com\/[^/]+\/events\/([^/?#]+)/i;

/** The group slug when a link points at a Meetup group itself, not one event. */
export function meetupGroupSlug(link: string): string | null {
  const match = link.match(MEETUP_GROUP_RE);
  return match ? match[1].toLowerCase() : null;
}

function meetupEventId(link: string): string | null {
  const match = link.match(MEETUP_EVENT_RE);
  return match ? match[1].toLowerCase() : null;
}

function hasSetDay(listing: Listing): boolean {
  return Boolean(listing.date || listing.monthlyOn || listing.days?.length);
}

export type IcsEvent = {
  uid: string;
  summary: string;
  start: string; // ISO; venue-local (no zone) unless the feed gave UTC
  url?: string;
  cancelled: boolean;
};

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, " ")
    .replace(/\\([,;\\])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

// DTSTART forms: 20270104T180000 (with TZID, venue-local), 20270104T230000Z
// (UTC), or 20270104 (all day).
function parseIcsDate(value: string): string | null {
  const m = value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  // All-day: local midnight, so the calendar puts it on the right day.
  if (!h) return `${y}-${mo}-${d}T00:00:00`;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}${z ? "Z" : ""}`;
}

export function parseIcs(text: string): IcsEvent[] {
  const lines = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
  const events: IcsEvent[] = [];
  let current: Partial<IcsEvent> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      current = { cancelled: false };
      continue;
    }
    if (line === "END:VEVENT") {
      if (current?.uid && current.summary && current.start) events.push(current as IcsEvent);
      current = null;
      continue;
    }
    if (!current) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const name = line.slice(0, colon).split(";")[0].toUpperCase();
    const value = line.slice(colon + 1);
    if (name === "UID") current.uid = value.trim();
    else if (name === "SUMMARY") current.summary = unescapeText(value);
    else if (name === "DTSTART") current.start = parseIcsDate(value) ?? undefined;
    else if (name === "URL") current.url = value.trim();
    else if (name === "STATUS") current.cancelled = value.trim().toUpperCase() === "CANCELLED";
  }
  return events;
}

export function scheduleText(start: string): string {
  // Venue-local times have no zone: show the clock time as written.
  const zoned = start.endsWith("Z");
  const when = new Date(zoned ? start : `${start}Z`);
  const options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: zoned ? "America/New_York" : "UTC",
  };
  if (zoned || !start.endsWith("T00:00:00")) {
    options.hour = "numeric";
    options.minute = "2-digit";
  }
  return when.toLocaleString("en-US", options);
}

// The current Eastern wall-clock time, read as if it were UTC, so it can be
// compared with venue-local feed times (which have no zone).
export function easternWallClockMs(now: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(now));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
}

function inWindow(start: string, now: number): boolean {
  // From an hour ago (a day ago for all-day events) to 30 days out.
  const zoned = start.endsWith("Z");
  const t = new Date(zoned ? start : `${start}Z`).getTime();
  const ref = zoned ? now : easternWallClockMs(now);
  const allDay = !zoned && start.endsWith("T00:00:00");
  const grace = allDay ? 86400000 : 60 * 60 * 1000;
  return !Number.isNaN(t) && t >= ref - grace && t <= ref + WINDOW_DAYS * 86400000;
}

// Only the parsed events are cached (the raw feed can be large).
export const fetchGroupIcs = unstable_cache(
  async (slug: string): Promise<IcsEvent[]> => {
    try {
      const res = await fetch(`https://www.meetup.com/${slug}/events/ical/`, {
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) return [];
      const text = await res.text();
      if (!text.includes("BEGIN:VCALENDAR")) return [];
      return parseIcs(text);
    } catch {
      return [];
    }
  },
  ["meetup-group-ics-v1"],
  { revalidate: REVALIDATE_SECONDS },
);

/** Which listings get a Meetup feed: one no-set-day listing per group, and
 *  only when no other listing covers that group already. A group with
 *  hand-picked event listings (Cincinnati Adventurers Guild) is curated on
 *  purpose, for example leaving out holiday sessions, so it is skipped. */
export function meetupFeedTargets(listings: Listing[]): Map<string, Listing> {
  const rootsBySlug = new Map<string, Listing[]>();
  const curated = new Set<string>();
  for (const listing of listings) {
    const slug = meetupGroupSlug(listing.link);
    if (slug) {
      rootsBySlug.set(slug, [...(rootsBySlug.get(slug) ?? []), listing]);
      continue;
    }
    const eventGroup = listing.link.match(/meetup\.com\/([^/?#]+)\/events\/[^/?#]+/i);
    if (eventGroup) curated.add(eventGroup[1].toLowerCase());
  }
  const targets = new Map<string, Listing>();
  for (const [slug, roots] of rootsBySlug) {
    if (curated.has(slug)) continue;
    const open = roots.filter((r) => !hasSetDay(r));
    // A group with several listings (say, a store that hosts it plus its
    // own monthly nights) is fed through its one venue-less "see Meetup"
    // listing. The set-day nights keep their own listings and their dates
    // are skipped in the feed (see setDayCovers).
    const candidates = open.length > 1 ? open.filter((r) => !r.venue) : open;
    if (candidates.length === 1) targets.set(slug, candidates[0]);
  }
  return targets;
}

/** Set-day listings that share each target's Meetup group. */
export function setDayRoots(listings: Listing[]): Map<string, Listing[]> {
  const out = new Map<string, Listing[]>();
  for (const listing of listings) {
    const slug = meetupGroupSlug(listing.link);
    if (!slug || !hasSetDay(listing) || listing.date) continue;
    out.set(slug, [...(out.get(slug) ?? []), listing]);
  }
  return out;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

// UTC timestamps (ending in Z) become the Eastern day; venue-local times keep their own day.
function easternDay(iso: string): string {
  return iso.endsWith("Z")
    ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" })
    : iso.slice(0, 10);
}

// Words too common in game-night titles to tie an event to one listing.
const COMMON_WORDS = new Set([
  "game", "games", "gaming", "night", "nights", "board", "boardgame", "boardgames",
  "tabletop", "group", "club", "meetup", "play", "monthly", "weekly", "public",
  "library", "street", "with", "and", "the",
]);

function distinctWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []).filter((w) => !COMMON_WORDS.has(w));
}

/**
 * True when a hand-written weekly or monthly listing of the same group
 * already covers this event: same day, and the event title names that
 * listing (a word from its name or venue, like "STGA" or "Scottdale").
 * Another night the group posts on the same weekday still comes through.
 */
export function setDayCovers(roots: Listing[], start: string, summary: string, groupName = ""): boolean {
  // The group's own name is in many of its titles, so it never ties an event to one night.
  const groupWords = new Set(distinctWords(groupName));
  const title = new Set(distinctWords(summary).filter((w) => !groupWords.has(w)));
  const ymd = easternDay(start);
  const weekday = WEEKDAYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()];
  const nth = Math.ceil(Number(ymd.slice(8, 10)) / 7);
  return roots.some((r) => {
    if (!distinctWords(`${r.name} ${r.venue ?? ""}`).some((w) => title.has(w))) return false;
    if (r.startsOn && ymd < r.startsOn) return false;
    if (r.monthlyOn) return r.monthlyOn.day === weekday && r.monthlyOn.nth === nth;
    return Boolean(r.days?.includes(weekday));
  });
}

export type MeetupFeedResult = {
  listings: Listing[];
  /** Ids of the no-set-day listings that now have real dates. */
  coveredIds: Set<string>;
};

export function meetupEventsToListings(
  group: Listing,
  slug: string,
  events: IcsEvent[],
  knownEventIds: Set<string>,
  now: number,
  coveredBy: Listing[] = [],
): { items: Listing[]; complete: boolean } {
  const upcoming = events
    .filter((e) => !e.cancelled && inWindow(e.start, now))
    .filter((e) => !setDayCovers(coveredBy, e.start, e.summary, group.name))
    .filter((e) => {
      const id = e.url ? meetupEventId(e.url) : null;
      return !id || !knownEventIds.has(id);
    })
    .sort((a, b) => a.start.localeCompare(b.start));
  const items = upcoming.slice(0, MAX_EVENTS_PER_GROUP).map((e) => {
      const eventId = (e.url && meetupEventId(e.url)) || e.uid.replace(/[^a-z0-9]/gi, "").slice(0, 40);
      return {
        id: `mu-${slug}-${eventId}`,
        name: e.summary,
        // Credit the group, not a store that also links to its Meetup page.
        host: group.host ?? group.name,
        category: group.category,
        city: group.city,
        schedule: scheduleText(e.start),
        date: e.start,
        cost: "See Meetup for cost",
        link: e.url?.startsWith("https://") ? e.url : group.link,
        // Meetup's feed has no address, and groups move around, so the
        // group's home area stands in for distance and the venue is left
        // to the event page.
        note: `${group.name} on Meetup. Check the event page for the venue.`,
        // A group that welcomes new players says so on its listing, not
        // on every event title.
        beginnerFriendly: group.beginnerFriendly ?? (isBeginnerFriendly(group) || undefined),
        kidFriendly: group.kidFriendly ?? (isKidFriendly(group) || undefined),
        gameTypes: group.gameTypes,
        larpTypes: group.larpTypes,
        lat: group.lat,
        lng: group.lng,
      } satisfies Listing;
    });
  return { items, complete: upcoming.length <= MAX_EVENTS_PER_GROUP };
}

export async function getMeetupFeedListings(listings: Listing[]): Promise<MeetupFeedResult> {
  const targets = meetupFeedTargets(listings);
  const knownEventIds = new Set(
    listings.flatMap((l) => {
      const id = meetupEventId(l.link);
      return id ? [id] : [];
    }),
  );
  const setDays = setDayRoots(listings);
  const now = Date.now();
  const results = await Promise.all(
    [...targets].map(async ([slug, group]) => {
      const events = await fetchGroupIcs(slug);
      return {
        group,
        ...meetupEventsToListings(group, slug, events, knownEventIds, now, setDays.get(slug) ?? []),
      };
    }),
  );
  const coveredIds = new Set<string>();
  const out: Listing[] = [];
  for (const { group, items, complete } of results) {
    if (items.length === 0) continue;
    // Keep the group's own "see Meetup" listing when it has more dates
    // than we show, so it never looks like the group stops meeting.
    if (complete) coveredIds.add(group.id);
    out.push(...items);
  }
  return { listings: out, coveredIds };
}

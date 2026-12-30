import { lookup } from "node:dns";
import { get } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { unstable_cache } from "next/cache";
import { LISTINGS, type Listing } from "@/data/gaming-listings";
import {
  fetchGroupIcs,
  inWindow,
  meetupEventsToListings,
  meetupGroupSlug,
  scheduleText,
  setDayCovers,
} from "@/lib/meetup-feeds";
import { hostOf } from "@/lib/listing-host";
import { startMinutes } from "@/lib/listing-tags";

// Pulls dates for an approved listing straight from the host's own calendar,
// when it is a kind we can read: a Meetup group, a WordPress site using The
// Events Calendar, or a Squarespace events page. Facebook can't be read.

export type FeedKind = "meetup" | "tribe" | "squarespace";
export type Feed = { kind: FeedKind; url: string };
/** `start` is the venue's own clock time, with no zone. */
export type FeedEvent = { id: string; title: string; start: string; link: string };
export type ApprovedListing = Listing & { feed?: Feed };

const REVALIDATE_SECONDS = 6 * 60 * 60;
const TIMEOUT_MS = 5000;
const MAX_BYTES = 4_000_000;
const MAX_EVENTS = 20;

// The link came from a stranger, so only plain public websites are fetched:
// never an IP address or a name that points inside a private network.
function privateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v6 = ip.toLowerCase();
    if (v6.startsWith("::ffff:")) return privateAddress(v6.slice(7));
    return !/^[23]/.test(v6);
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

// Checked as the connection is made, so a name can't pass the check with one
// address and then connect to another.
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, found) => {
    if (error) return callback(error, "", 0);
    if (found.length === 0 || found.some((a) => privateAddress(a.address))) {
      return callback(new Error("link not allowed"), "", 0);
    }
    if (options.all) return callback(null, found);
    callback(null, found[0].address, found[0].family);
  });
};

function getPublic(url: URL, signal: AbortSignal): Promise<{ next: string | null; body: string | null }> {
  if (url.protocol !== "https:" || url.port || url.username || url.password) throw new Error("link not allowed");
  if (isIP(url.hostname.replace(/^\[|\]$/g, "")) || !url.hostname.includes(".")) throw new Error("link not allowed");
  return new Promise((resolve, reject) => {
    const req = get(
      url,
      {
        lookup: publicLookup,
        signal,
        headers: { Accept: "application/json", "User-Agent": "CONingtonWebsite/1.0 (https://conington.org)" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const next = status >= 300 && status < 400 ? (res.headers.location ?? null) : null;
        if (next || status !== 200 || !/json/i.test(res.headers["content-type"] ?? "")) {
          res.destroy();
          return resolve({ next, body: null });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) return res.destroy(new Error("page too big"));
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ next: null, body: Buffer.concat(chunks).toString("utf8") }));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
  });
}

async function fetchPublicJson(start: string): Promise<unknown> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(start);
  for (let hop = 0; hop < 4; hop++) {
    const { next, body } = await getPublic(url, signal);
    if (!next) return body === null ? null : JSON.parse(body);
    url = new URL(next, url);
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", nbsp: " ", lt: "<", gt: ">" };
function plainText(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&([a-z]+);/gi, (all, name) => ENTITIES[name.toLowerCase()] ?? all)
    .trim()
    .slice(0, 140);
}

export function parseTribe(data: unknown): FeedEvent[] | null {
  const events = (data as { events?: unknown } | null)?.events;
  if (!Array.isArray(events)) return null;
  return events.flatMap((e) => {
    if (typeof e?.title !== "string" || typeof e.url !== "string" || !e.url.startsWith("https://")) return [];
    if (typeof e.start_date !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(e.start_date)) return [];
    return [{ id: String(e.id), title: plainText(e.title), start: e.start_date.replace(" ", "T"), link: e.url }];
  });
}

export function parseSquarespace(data: unknown, origin: string): FeedEvent[] | null {
  const upcoming = (data as { upcoming?: unknown } | null)?.upcoming;
  if (!Array.isArray(upcoming)) return null;
  // Squarespace gives a moment in time; show it on the venue's own clock.
  const zone = (data as { website?: { timeZone?: unknown } }).website?.timeZone;
  return upcoming.flatMap((e) => {
    if (typeof e?.title !== "string" || typeof e.startDate !== "number" || typeof e.fullUrl !== "string") return [];
    if (!e.fullUrl.startsWith("/")) return [];
    const at = new Date(e.startDate);
    if (Number.isNaN(at.getTime())) return [];
    return [{ id: String(e.id), title: plainText(e.title), start: localClock(at, zone), link: `${origin}${e.fullUrl}` }];
  });
}

async function readFeed(feed: Feed): Promise<FeedEvent[] | null> {
  try {
    if (feed.kind === "tribe") return parseTribe(await fetchPublicJson(feed.url));
    if (feed.kind === "squarespace") return parseSquarespace(await fetchPublicJson(feed.url), new URL(feed.url).origin);
  } catch {
    // A site that is down or blocks us just has no dates to pull.
  }
  return null;
}

const readFeedCached = unstable_cache(
  async (kind: FeedKind, url: string) => (await readFeed({ kind, url })) ?? [],
  ["calendar-site-feed-v1"],
  { revalidate: REVALIDATE_SECONDS },
);

export type FeedCheck = { feed: Feed; count: number; titles: string[] };

/** Looks for a calendar we can read behind a listing's link. */
export async function detectFeed(link: string): Promise<FeedCheck | null> {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  const slug = meetupGroupSlug(link);
  if (slug) {
    // A group already on the calendar is pulled or hand-picked already.
    if (LISTINGS.some((l) => l.link.match(/meetup\.com\/([^/?#]+)/i)?.[1].toLowerCase() === slug)) return null;
    const now = Date.now();
    const upcoming = (await fetchGroupIcs(slug)).filter((e) => !e.cancelled && inWindow(e.start, now));
    if (upcoming.length === 0) return null;
    return {
      feed: { kind: "meetup", url: `https://www.meetup.com/${slug}/` },
      count: upcoming.length,
      titles: upcoming.slice(0, 5).map((e) => e.summary),
    };
  }
  if (/(^|\.)(facebook\.com|fb\.me|instagram\.com|discord\.gg|discord\.com|meetup\.com)$/i.test(url.hostname)) return null;
  // Stores the calendar already pulls by hand-built code.
  if (/(^|\.)(tabletopcincy\.com|freeparkingbar\.com|woodburngames\.com)$/i.test(url.hostname)) return null;
  const page = `${url.origin}${url.pathname}`;
  const tries: Feed[] = [
    { kind: "tribe", url: `${url.origin}/wp-json/tribe/events/v1/events?per_page=50` },
    { kind: "squarespace", url: `${page}?format=json` },
  ];
  if (url.pathname !== "/events") tries.push({ kind: "squarespace", url: `${url.origin}/events?format=json` });
  const now = Date.now();
  const results = await Promise.all(tries.map((feed) => readFeed(feed)));
  for (const [i, events] of results.entries()) {
    const upcoming = (events ?? []).filter((e) => inWindow(e.start, now));
    if (upcoming.length > 0) {
      return { feed: tries[i], count: upcoming.length, titles: upcoming.slice(0, 5).map((e) => e.title) };
    }
  }
  return null;
}

/** The pulled date is the listing's own night ("every Tuesday"), so showing it too would double it up. */
function sameNight(listing: Listing, event: Listing): boolean {
  const start = event.date!;
  // Same day and a shared word in the title, or the same day and start time.
  if (setDayCovers([listing], start, event.name)) return true;
  return setDayCovers([listing], start, listing.name) && startMinutes(listing) === startMinutes(event);
}

export function mergeFeed(listing: Listing, dated: Listing[], complete: boolean): Listing[] {
  // A repeating game stays, so nights past the pulled dates still show.
  if (listing.monthlyOn || listing.days?.length) return [listing, ...dated.filter((d) => !sameNight(listing, d))];
  return dated.length > 0 && complete ? dated : [listing, ...dated];
}

function eventsToListings(group: Listing, events: FeedEvent[], now: number): { items: Listing[]; complete: boolean } {
  const upcoming = events
    .filter((e) => e.title && inWindow(e.start, now))
    .sort((a, b) => a.start.localeCompare(b.start));
  const items = upcoming.slice(0, MAX_EVENTS).map((e) => ({
    id: `${group.id}-${e.id.replace(/[^a-z0-9]/gi, "").slice(0, 40)}`,
    name: e.title,
    host: group.host ?? group.name,
    category: group.category,
    city: group.city,
    venue: group.venue,
    schedule: scheduleText(e.start),
    date: e.start,
    cost: "See listing for cost",
    link: e.link,
    gameTypes: group.gameTypes,
    lat: group.lat,
    lng: group.lng,
  }) satisfies Listing);
  return { items, complete: upcoming.length <= MAX_EVENTS };
}

function localClock(at: Date, zone: unknown): string {
  const read = (timeZone: string) => at.toLocaleString("sv-SE", { timeZone }).replace(" ", "T");
  try {
    if (typeof zone === "string" && zone) return read(zone);
  } catch {
    // An unknown zone name: use ours.
  }
  return read("America/New_York");
}

/** Approved listings, with the dates pulled from any calendar they have. */
export async function expandApproved(approved: ApprovedListing[]): Promise<Listing[]> {
  const now = Date.now();
  const out = await Promise.all(
    approved.map(async ({ feed, ...base }) => {
      if (!feed) return [base];
      // One name for the listing and its pulled dates, so following it covers both.
      const listing: Listing = { ...base, host: hostOf(base).label };
      if (feed.kind === "meetup") {
        const slug = meetupGroupSlug(feed.url);
        if (!slug) return [listing];
        const { items, complete } = meetupEventsToListings(listing, slug, await fetchGroupIcs(slug), new Set(), now);
        return mergeFeed(listing, items.map((l) => ({ ...l, live: true })), complete);
      }
      const { items, complete } = eventsToListings(listing, await readFeedCached(feed.kind, feed.url), now);
      return mergeFeed(listing, items.map((l) => ({ ...l, live: true })), complete);
    }),
  );
  return out.flat();
}

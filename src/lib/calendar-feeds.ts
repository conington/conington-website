import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { unstable_cache } from "next/cache";
import { LISTINGS, type Listing } from "@/data/gaming-listings";
import {
  easternWallClockMs,
  fetchGroupIcs,
  meetupEventsToListings,
  meetupGroupSlug,
  scheduleText,
} from "@/lib/meetup-feeds";

// Pulls dates for an approved listing straight from the host's own calendar,
// when it is a kind we can read: a Meetup group, a WordPress site using The
// Events Calendar, or a Squarespace events page. Facebook can't be read.

export type FeedKind = "meetup" | "tribe" | "squarespace";
export type Feed = { kind: FeedKind; url: string };
/** `start` is the venue's own clock time with no zone, or UTC ending in Z. */
export type FeedEvent = { id: string; title: string; start: string; link: string };
export type ApprovedListing = Listing & { feed?: Feed };

const REVALIDATE_SECONDS = 6 * 60 * 60;
const TIMEOUT_MS = 5000;
const MAX_BYTES = 4_000_000;
const WINDOW_DAYS = 30;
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

async function assertPublic(url: URL): Promise<void> {
  if (url.protocol !== "https:" || url.port || url.username || url.password) throw new Error("link not allowed");
  if (isIP(url.hostname.replace(/^\[|\]$/g, "")) || !url.hostname.includes(".")) throw new Error("link not allowed");
  const found = await lookup(url.hostname, { all: true });
  if (found.length === 0 || found.some((a) => privateAddress(a.address))) throw new Error("link not allowed");
}

async function fetchPublicJson(start: string): Promise<unknown> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(start);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, {
      cache: "no-store",
      redirect: "manual",
      signal,
      headers: { Accept: "application/json" },
    });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (next) {
      await res.body?.cancel();
      url = new URL(next, url);
      continue;
    }
    if (!res.ok || !res.body || !/json/i.test(res.headers.get("content-type") ?? "")) {
      await res.body?.cancel();
      return null;
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > MAX_BYTES) throw new Error("page too big");
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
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
  return upcoming.flatMap((e) => {
    if (typeof e?.title !== "string" || typeof e.startDate !== "number" || typeof e.fullUrl !== "string") return [];
    if (!e.fullUrl.startsWith("/")) return [];
    const at = new Date(e.startDate);
    if (Number.isNaN(at.getTime())) return [];
    return [{ id: String(e.id), title: plainText(e.title), start: at.toISOString(), link: `${origin}${e.fullUrl}` }];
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
    if (LISTINGS.some((l) => l.link.toLowerCase().includes(`meetup.com/${slug}/`))) return null;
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

function inWindow(start: string, now: number): boolean {
  const zoned = start.endsWith("Z");
  const at = new Date(zoned ? start : `${start}Z`).getTime();
  const ref = zoned ? now : easternWallClockMs(now);
  return !Number.isNaN(at) && at >= ref - 3_600_000 && at <= ref + WINDOW_DAYS * 86_400_000;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** The date is one of the listing's own nights ("every Tuesday"). */
export function isListingNight(listing: Listing, ymd: string): boolean {
  if (listing.startsOn && ymd < listing.startsOn) return false;
  const weekday = WEEKDAYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()];
  if (listing.monthlyOn) {
    return listing.monthlyOn.day === weekday && listing.monthlyOn.nth === Math.ceil(Number(ymd.slice(8, 10)) / 7);
  }
  return Boolean(listing.days?.includes(weekday));
}

export function mergeFeed(listing: Listing, dated: Listing[], complete: boolean): Listing[] {
  if (dated.length === 0) return [listing];
  // With real dates for its own night the repeating listing would show that
  // night twice, so the dates stand in for it. If the host's calendar
  // doesn't list that night, both stay.
  const setDay = Boolean(listing.monthlyOn || listing.days?.length);
  const covered = setDay ? dated.some((d) => isListingNight(listing, d.date!.slice(0, 10))) : complete;
  return covered ? dated : [listing, ...dated];
}

function eventsToListings(group: Listing, events: FeedEvent[], now: number): { items: Listing[]; complete: boolean } {
  const upcoming = events
    .filter((e) => e.title && inWindow(e.start, now))
    .map((e) => ({ ...e, local: easternLocal(e.start) }))
    .sort((a, b) => a.local.localeCompare(b.local));
  const items = upcoming.slice(0, MAX_EVENTS).map((e) => ({
    id: `${group.id}-${e.id.replace(/[^a-z0-9]/gi, "").slice(0, 40)}`,
    name: e.title,
    host: group.host ?? group.name,
    category: group.category,
    city: group.city,
    venue: group.venue,
    schedule: scheduleText(e.local),
    date: e.local,
    cost: "See listing for cost",
    link: e.link,
    gameTypes: group.gameTypes,
    lat: group.lat,
    lng: group.lng,
  }) satisfies Listing);
  return { items, complete: upcoming.length <= MAX_EVENTS };
}

/** UTC times become the Eastern clock time, so an evening stays on its own day. */
export function easternLocal(start: string): string {
  if (!start.endsWith("Z")) return start;
  return new Date(easternWallClockMs(new Date(start).getTime())).toISOString().slice(0, 19);
}

/** Approved listings, with the dates pulled from any calendar they have. */
export async function expandApproved(approved: ApprovedListing[]): Promise<Listing[]> {
  const now = Date.now();
  const out = await Promise.all(
    approved.map(async ({ feed, ...listing }) => {
      if (!feed) return [listing];
      if (feed.kind === "meetup") {
        const slug = meetupGroupSlug(feed.url);
        if (!slug) return [listing];
        const { items, complete } = meetupEventsToListings(listing, slug, await fetchGroupIcs(slug), new Set(), now);
        const local = items.map((l) => ({ ...l, date: easternLocal(l.date!), live: true }));
        return mergeFeed(listing, local, complete);
      }
      const { items, complete } = eventsToListings(listing, await readFeedCached(feed.kind, feed.url), now);
      return mergeFeed(listing, items.map((l) => ({ ...l, live: true })), complete);
    }),
  );
  return out.flat();
}

// "This Week Near Me": the next 7 days of game nights near one town, as an
// email. This file only builds the email; it sends nothing. The sign-up
// box and the weekly job stay off until WEEKLY_DIGEST_ENABLED is "1" and
// a Sender group id is set (WEEKLY_DIGEST_GROUP_ID), which only happens
// once Shaun says go.

import type { Day, Listing } from "@/data/gaming-listings";
import type { CoveredArea } from "@/lib/covered-areas";
import { haversineMiles } from "@/lib/geo";
import { isBeginnerFriendly, startMinutes } from "@/lib/listing-tags";

export function weeklyDigestEnabled(): boolean {
  return process.env.WEEKLY_DIGEST_ENABLED === "1" && Boolean(process.env.WEEKLY_DIGEST_GROUP_ID);
}

const DAYS: Day[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SITE = "https://conington.org";
const PINK = "#ea4383";

export type DigestDay = { date: string; label: string; items: Listing[] };
export type Digest = { area: CoveredArea; miles: number; days: DigestDay[]; picks: Listing[]; total: number };

// Calendar dates as YYYY-MM-DD, counted in plain days from `start`.
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function weekdayOf(ymd: string): Day {
  return DAYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()];
}

function nthWeekdayMatches(ymd: string, monthlyOn: NonNullable<Listing["monthlyOn"]>): boolean {
  if (weekdayOf(ymd) !== monthlyOn.day) return false;
  const dayOfMonth = Number(ymd.slice(8, 10));
  return Math.ceil(dayOfMonth / 7) === monthlyOn.nth;
}

// UTC timestamps (ending in Z) become the Eastern day; venue-local times keep their own day.
function easternDay(iso: string): string {
  return iso.endsWith("Z")
    ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" })
    : iso.slice(0, 10);
}

function onDate(l: Listing, ymd: string): boolean {
  if (l.date) {
    const start = easternDay(l.date);
    const end = easternDay(l.endDate ?? l.date);
    return ymd >= start && ymd <= (end < start ? start : end);
  }
  if (l.startsOn && ymd < l.startsOn) return false;
  if (l.monthlyOn) return nthWeekdayMatches(ymd, l.monthlyOn);
  return Boolean(l.days?.includes(weekdayOf(ymd)));
}

function near(area: CoveredArea, l: Listing, miles: number): boolean {
  if (l.lat != null && l.lng != null) return haversineMiles(area.lat, area.lng, l.lat, l.lng) <= miles;
  return l.city.trim().toLowerCase().startsWith(area.city.toLowerCase());
}

/** The next 7 days (from `startYmd`, Eastern) of listings near `area`. */
export function buildDigest(listings: Listing[], area: CoveredArea, miles: number, startYmd: string): Digest {
  const local = listings.filter((l) => l.category !== "convention" && near(area, l, miles));
  const byTime = (a: Listing, b: Listing) =>
    (startMinutes(a) ?? 24 * 60) - (startMinutes(b) ?? 24 * 60) || a.name.localeCompare(b.name);
  const days: DigestDay[] = [];
  for (let i = 0; i < 7; i++) {
    const ymd = addDays(startYmd, i);
    const items = local.filter((l) => onDate(l, ymd)).sort(byTime);
    const label = new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    if (items.length > 0) days.push({ date: ymd, label, items });
  }
  // Picks: one-off events first (they don't come back next week), then
  // beginner-friendly nights, at most 3, each only once.
  const seen = new Set<string>();
  const unique = days.flatMap((d) => d.items).filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)));
  const picks = [
    ...unique.filter((l) => l.date && !l.live),
    ...unique.filter((l) => !l.date && isBeginnerFriendly(l)),
  ]
    .filter((l, i, arr) => arr.findIndex((x) => x.id === l.id) === i)
    .slice(0, 3);
  return { area, miles, days, picks, total: unique.length };
}

function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function href(link: string): string {
  if (/^\/(?!\/)/.test(link)) return `${SITE}${link}`;
  return /^https:\/\//i.test(link) ? link : `${SITE}/gaming-calendar`;
}

function itemHtml(l: Listing): string {
  const where = esc(l.venue ? `${l.venue}, ${l.city}` : l.city);
  return `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">
<a href="${esc(href(l.link))}" style="color:#000;font-weight:bold;text-decoration:none">${esc(l.name)}</a>
<div style="font-size:13px;color:#444">${esc(l.schedule)}</div>
<div style="font-size:12px;color:#777">${where} &middot; ${esc(l.cost)}</div>
</td></tr>`;
}

/** Email-safe HTML (inline styles, tables). Sender adds the unsubscribe footer. */
export function digestHtml(d: Digest): string {
  const town = d.area.city.split(",")[0];
  const calendar = `${SITE}/gaming-calendar/${d.area.slug}`;
  const picks = d.picks.length
    ? `<h2 style="font-size:18px;color:${PINK};margin:24px 0 4px">Worth the trip</h2><table width="100%" cellpadding="0" cellspacing="0">${d.picks.map(itemHtml).join("")}</table>`
    : "";
  const days = d.days
    .map(
      (day) =>
        `<h3 style="font-size:15px;margin:20px 0 4px;text-transform:uppercase;letter-spacing:1px">${esc(day.label)}</h3><table width="100%" cellpadding="0" cellspacing="0">${day.items.map(itemHtml).join("")}</table>`,
    )
    .join("");
  const empty = d.days.length
    ? ""
    : `<p>No game nights with set dates near ${esc(town)} this week. <a href="${calendar}" style="color:${PINK}">See the stores and groups that post their own schedules</a>.</p>`;
  return `<!doctype html><html><body style="margin:0;background:#fff">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;font-family:Arial,Helvetica,sans-serif;color:#000;padding:16px">
<tr><td style="background:#000;color:#fff;padding:16px">
<div style="font-size:12px;letter-spacing:3px;color:${PINK};text-transform:uppercase">CONington Gaming Calendar</div>
<div style="font-size:26px;font-weight:bold;text-transform:uppercase">This week near ${esc(town)}</div>
<div style="font-size:13px;color:#ccc">${d.total} game ${d.total === 1 ? "night" : "nights"} within ${d.miles} miles</div>
</td></tr>
<tr><td>${picks}${days}${empty}
<p style="margin-top:28px;font-size:13px"><a href="${calendar}" style="color:${PINK}">Full ${esc(town)} guide</a> &middot; <a href="${SITE}/gaming-calendar#add-listing" style="color:${PINK}">Add a game night</a> &middot; <a href="${SITE}/gaming-calendar#fix-listing" style="color:${PINK}">Fix a listing</a></p>
<p style="font-size:12px;color:#777">Times can change. Check with the host before you head out.</p>
</td></tr></table></td></tr></table></body></html>`;
}

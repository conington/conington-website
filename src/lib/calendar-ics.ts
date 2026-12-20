import type { Listing } from "@/data/gaming-listings";

// Builds a one-event .ics file for a dated listing, so it can be added to
// Apple, Google, or Outlook calendars. Times are written as "floating"
// local times, the same wall-clock time the listing shows.

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function parseLocal(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(iso);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
}

function icsDate(d: Date) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

function icsDateTime(d: Date) {
  return `${icsDate(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

function escapeText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// Lines over 75 octets must be folded per RFC 5545.
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  out.push(rest);
  return out.join("\r\n");
}

export function canAddToCalendar(listing: Listing): boolean {
  return Boolean(listing.date && /^\d{4}-\d{2}-\d{2}/.test(listing.date));
}

// A time with Z or +hh:mm is a real instant (some live feeds send UTC);
// one without is the venue's own wall-clock time.
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/;

function icsUtc(d: Date) {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}

export function buildIcs(listing: Listing, siteOrigin: string): string | null {
  if (!listing.date) return null;
  const zoned = HAS_ZONE.test(listing.date);
  const start = zoned ? new Date(listing.date) : parseLocal(listing.date);
  if (!start || Number.isNaN(start.getTime())) return null;
  const endRaw = listing.endDate;
  const end = endRaw ? (HAS_ZONE.test(endRaw) ? new Date(endRaw) : parseLocal(endRaw)) : null;
  const allDay =
    !zoned && (!/T\d/.test(listing.date) || (start.getHours() === 0 && start.getMinutes() === 0));

  let dtStart: string;
  let dtEnd: string;
  if (zoned) {
    const finish = end && end > start ? end : new Date(start.getTime() + 2 * 60 * 60 * 1000);
    dtStart = `DTSTART:${icsUtc(start)}`;
    dtEnd = `DTEND:${icsUtc(finish)}`;
  } else if (allDay) {
    const lastDay = end ?? start;
    const dayAfter = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() + 1);
    dtStart = `DTSTART;VALUE=DATE:${icsDate(start)}`;
    dtEnd = `DTEND;VALUE=DATE:${icsDate(dayAfter)}`;
  } else {
    // No end time listed: block out two hours.
    const finish = end && end > start ? end : new Date(start.getTime() + 2 * 60 * 60 * 1000);
    dtStart = `DTSTART:${icsDateTime(start)}`;
    dtEnd = `DTEND:${icsDateTime(finish)}`;
  }

  const url = listing.link.startsWith("/") ? `${siteOrigin}${listing.link}` : listing.link;
  const location = [listing.venue, listing.city].filter(Boolean).join(", ");
  const description = [listing.schedule, listing.cost, listing.note, url].filter(Boolean).join("\n");
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CONington//Gaming Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${listing.id}@conington.org`,
    `DTSTAMP:${stamp}`,
    dtStart,
    dtEnd,
    `SUMMARY:${escapeText(listing.name)}`,
    location ? `LOCATION:${escapeText(location)}` : "",
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .map(fold)
    .join("\r\n");
}

export function downloadIcs(listing: Listing) {
  const ics = buildIcs(listing, window.location.origin);
  if (!ics) return;
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${listing.id.replace(/[^a-z0-9-]+/gi, "-").slice(0, 60) || "event"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

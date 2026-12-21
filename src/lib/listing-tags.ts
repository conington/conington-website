// Tags worked out from a listing's own text: whether it welcomes beginners,
// and when it starts and ends. Both are read from the words the host wrote
// (name, schedule, note), so new listings get them without extra fields.

import type { Listing } from "@/data/gaming-listings";

const BEGINNER_RE =
  /\b(beginners?|new players?|newcomers?|new to (the )?(game|hobby)|learn[- ]to[- ]play|learn how to play|we(?:'ll| will)? teach|teaches|teaching|all (skill|experience) levels|no experience( needed| necessary| required)?|first[- ]timers?|intro(duction)? to|demo(s|nstrations?)?)\b/gi;
// "not for beginners", "closed to new players", "no newcomers".
const NEGATION_BEFORE_RE = /\b(no|not|not for|closed to|without|isn't for|aren't for)\s+(the\s+)?$/i;
const NEGATION_AFTER_RE = /^\s+(not welcome|need not apply)/i;

/** True when the host says new players are welcome, or the listing is flagged. */
export function isBeginnerFriendly(listing: Listing): boolean {
  if (listing.beginnerFriendly != null) return listing.beginnerFriendly;
  const text = `${listing.name} ${listing.schedule} ${listing.note ?? ""}`;
  for (const m of text.matchAll(BEGINNER_RE)) {
    // "No experience needed" is a welcome, not a refusal.
    if (/^no experience/i.test(m[0])) return true;
    const before = text.slice(Math.max(0, m.index - 20), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 20);
    if (NEGATION_BEFORE_RE.test(before) || NEGATION_AFTER_RE.test(after)) continue;
    return true;
  }
  return false;
}

// Kid and family friendly: the host mentions kids, teens or families.
// "Family Time Games" (a store's name) alone doesn't count.
const KIDS_RE =
  /\b(?:kids?|children|child-friendly|famil(?:y|ies) (?:game|games|night|day|friendly|fun)|families|family-friendly|tweens?|teens?|youth|all ages|grades? \d+)\b|\bages? \d{1,2}\s*(?:\+|and up|(?:-|–|to)\s*\d)/i;
const ADULTS_ONLY_RE = /\b(adults? only|18\s*\+|21\s*\+|ages? (18|21) and (up|over)|no kids|no children)/i;

/** True when the listing says kids, teens or families are welcome, or is flagged. */
export function isKidFriendly(listing: Listing): boolean {
  if (listing.kidFriendly != null) return listing.kidFriendly;
  const text = `${listing.name} ${listing.schedule} ${listing.note ?? ""}`;
  return KIDS_RE.test(text) && !ADULTS_ONLY_RE.test(text);
}

// "6pm", "6:30 PM", "7-10pm" (the am/pm sits after the range), "noon".
const TIME_RE =
  /\b(noon|(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?:\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?))?)(?![\w/])/gi;

export type TimeRange = { start: number; end: number | null };

function toMinutes(hour: number, minute: number, ampm: string): number {
  return ((hour % 12) + (ampm === "p" ? 12 : 0)) * 60 + minute;
}

/** Start (and end, when given) in minutes after midnight, or null. */
export function parseScheduleRange(text: string): TimeRange | null {
  // A bare "5:30" before a time with am/pm ("Doors 5:30, games 7pm")
  // takes that am/pm, so the earlier time counts as the start.
  let pending: { hour: number; minute: number } | null = null;
  for (const m of text.matchAll(TIME_RE)) {
    if (m[1].toLowerCase() === "noon") return { start: 12 * 60, end: null };
    const hour = Number(m[2]);
    const minute = m[3] ? Number(m[3]) : 0;
    if (hour < 1 || hour > 12 || minute > 59) continue;
    let ampm = m[4]?.[0].toLowerCase();
    const endAmpm = m[7]?.[0].toLowerCase();
    if (!ampm && endAmpm) {
      // "7-10pm": the start shares the end's am/pm, unless the range
      // crosses noon or midnight ("11-2pm", "5-12am").
      ampm = endAmpm;
      if (Number(m[5]) % 12 < hour % 12) ampm = ampm === "a" ? "p" : "a";
    }
    if (!ampm) {
      if (m[3] && !pending) pending = { hour, minute };
      continue;
    }
    const start = toMinutes(hour, minute, ampm);
    if (pending) {
      const early = toMinutes(pending.hour, pending.minute, ampm);
      if (early <= start) return { start: early, end: null };
    }
    let end: number | null = null;
    if (m[5] && endAmpm) {
      const endHour = Number(m[5]);
      const endMinute = m[6] ? Number(m[6]) : 0;
      if (endHour >= 1 && endHour <= 12 && endMinute <= 59) end = toMinutes(endHour, endMinute, endAmpm);
    }
    return { start, end };
  }
  return null;
}

function zonedEasternMinutes(iso: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return get("hour") * 60 + get("minute");
}

/** Start and end times, venue-local, or null if unknown. */
export function listingTimes(listing: Listing): TimeRange | null {
  const fromText = parseScheduleRange(listing.schedule);
  if (listing.date) {
    const m = listing.date.match(/T(\d{2}):(\d{2})/);
    if (m) {
      const start = listing.date.endsWith("Z")
        ? zonedEasternMinutes(listing.date)
        : Number(m[1]) * 60 + Number(m[2]);
      // Midnight on a date with no time is an all-day item.
      if (start > 0 || listing.date.endsWith("Z")) {
        return { start, end: fromText?.start === start ? fromText.end : null };
      }
    }
  }
  return fromText;
}

export function startMinutes(listing: Listing): number | null {
  return listingTimes(listing)?.start ?? null;
}

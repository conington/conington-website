// Tags worked out from a listing's own text: whether it welcomes beginners,
// and what time it starts. Both are read from the words the host wrote
// (name, schedule, note), so new listings get them without extra fields.

import type { Listing } from "@/data/gaming-listings";

const BEGINNER_RE =
  /\b(beginners?|new players?|newcomers?|new to (the )?(game|hobby)|learn[- ]to[- ]play|learn how to play|we(?:'ll| will)? teach|teaches|teaching|all (skill|experience) levels|no experience|first[- ]timers?|intro(duction)? to|demo(s|nstrations?)?)\b/i;

/** True when the host says new players are welcome, or the listing is flagged. */
export function isBeginnerFriendly(listing: Listing): boolean {
  if (listing.beginnerFriendly != null) return listing.beginnerFriendly;
  return BEGINNER_RE.test(`${listing.name} ${listing.schedule} ${listing.note ?? ""}`);
}

// "6pm", "6:30 PM", "7-10pm" (the am/pm sits after the range), "noon".
const TIME_RE = /\b(noon|(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?:\s*(?:-|–|to)\s*(\d{1,2})(?::\d{2})?\s*(a\.?m\.?|p\.?m\.?))?)(?![\w/])/gi;

/** Start time in minutes after midnight, venue-local, or null if unknown. */
export function startMinutes(listing: Listing): number | null {
  if (listing.date) {
    const m = listing.date.match(/T(\d{2}):(\d{2})/);
    if (m && !listing.date.endsWith("Z")) {
      const mins = Number(m[1]) * 60 + Number(m[2]);
      if (mins > 0) return mins;
    } else if (m) {
      const d = new Date(listing.date);
      const et = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      }).formatToParts(d);
      const get = (t: string) => Number(et.find((p) => p.type === t)?.value);
      return get("hour") * 60 + get("minute");
    }
  }
  return parseScheduleStart(listing.schedule);
}

export function parseScheduleStart(text: string): number | null {
  for (const m of text.matchAll(TIME_RE)) {
    if (m[1].toLowerCase() === "noon") return 12 * 60;
    const hour = Number(m[2]);
    const minute = m[3] ? Number(m[3]) : 0;
    let ampm = m[4]?.[0].toLowerCase();
    if (!ampm && m[6]) {
      // "7-10pm": the start shares the end's am/pm, unless the range
      // crosses noon or midnight ("11-2pm", "5-12am").
      ampm = m[6][0].toLowerCase();
      if (Number(m[5]) % 12 < hour % 12) ampm = ampm === "a" ? "p" : "a";
    }
    if (!ampm || hour < 1 || hour > 12 || minute > 59) continue;
    let h = hour % 12;
    if (ampm === "p") h += 12;
    return h * 60 + minute;
  }
  return null;
}

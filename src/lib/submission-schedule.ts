import type { Day } from "@/data/gaming-listings";
import { parseScheduleRange } from "@/lib/listing-tags";

// Reads the free-text "Schedule or Date" a host typed ("First Saturday night
// every month starting at 7 PM") into the fields the calendar needs. It only
// pre-fills the review page: Shaun sees and can change everything before a
// listing goes up, so anything unclear is left as "no set day".

export const DAYS: Day[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type Repeats = "weekly" | "monthly" | "once" | "none";
export type Nth = 1 | 2 | 3 | 4;

export type ScheduleFields = {
  repeats: Repeats;
  days: Day[];
  nth: Nth;
  /** YYYY-MM-DD: the date itself for "once", else the first night (optional). */
  date: string;
  endDate: string;
  /** HH:MM, 24-hour, or "". */
  startTime: string;
  endTime: string;
  /** What visitors see when there is no set day. */
  text: string;
};

const DAY_RES: [RegExp, Day][] = [
  [/\bsun(?:days?|s)?\b/i, "Sunday"],
  [/\bmon(?:days?|s)?\b/i, "Monday"],
  [/\btue(?:s|sdays?)?\b/i, "Tuesday"],
  [/\bwed(?:s|nesdays?)?\b/i, "Wednesday"],
  [/\bthu(?:r|rs|rsdays?)?\b/i, "Thursday"],
  [/\bfri(?:days?|s)?\b/i, "Friday"],
  [/\bsat(?:urdays?|s)?\b/i, "Saturday"],
];
const NTH_RES: [RegExp, Nth][] = [
  [/\b(?:1st|first)\b/i, 1],
  [/\b(?:2nd|second)\b/i, 2],
  [/\b(?:3rd|third)\b/i, 3],
  [/\b(?:4th|fourth)\b/i, 4],
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const ISO_RE = /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/;
const US_RE = /\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}|\d{2}))?\b/;
const WORD_RE =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:-|–|to)\s*(\d{1,2})(?:st|nd|rd|th)?(?!\s*(?::|[ap]\.?m)))?(?:,?\s*(20\d{2}))?\b/i;

/** YYYY-MM-DD when it is a real calendar date. */
export function realDate(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d.toISOString().slice(0, 10);
}

// A date with no year means the next time it comes around.
function withYear(year: string | undefined, month: number, day: number, today: string): string | null {
  if (year) return realDate(year.length === 2 ? 2000 + Number(year) : Number(year), month, day);
  const thisYear = Number(today.slice(0, 4));
  const first = realDate(thisYear, month, day);
  return first && first >= today ? first : realDate(thisYear + 1, month, day);
}

function findDate(text: string, today: string): { date: string; endDate: string; rest: string; yearGuessed?: boolean } | null {
  const iso = text.match(ISO_RE);
  if (iso) {
    const date = realDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (date) return { date, endDate: "", rest: text.replace(iso[0], " ") };
  }
  const word = text.match(WORD_RE);
  if (word) {
    const month = MONTHS.indexOf(word[1].toLowerCase()) + 1;
    const date = withYear(word[4], month, Number(word[2]), today);
    if (date) {
      const end = word[3] ? realDate(Number(date.slice(0, 4)), month, Number(word[3])) : null;
      return { date, endDate: end && end > date ? end : "", rest: text.replace(word[0], " "), yearGuessed: !word[4] };
    }
  }
  const us = text.match(US_RE);
  if (us) {
    const date = withYear(us[3], Number(us[1]), Number(us[2]), today);
    if (date) return { date, endDate: "", rest: text.replace(us[0], " "), yearGuessed: !us[3] };
  }
  return null;
}

function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function findTimes(text: string): { startTime: string; endTime: string } {
  const range = parseScheduleRange(text);
  if (range) return { startTime: hhmm(range.start), endTime: range.end === null ? "" : hhmm(range.end) };
  // "5:30-9" with no am/pm: game nights are in the afternoon or evening.
  const bare = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\b/);
  if (bare) {
    const [from, to] = [Number(bare[1]), Number(bare[3])];
    if (from >= 1 && from <= 9 && to > from && to <= 11) {
      return {
        startTime: hhmm((from + 12) * 60 + Number(bare[2] ?? 0)),
        endTime: hhmm((to + 12) * 60 + Number(bare[4] ?? 0)),
      };
    }
  }
  return { startTime: "", endTime: "" };
}

export function parseSubmittedSchedule(raw: string, today: string): ScheduleFields {
  const text = raw.trim().replace(/\s+/g, " ");
  const found = findDate(text, today);
  const rest = found?.rest ?? text;
  const days = DAY_RES.filter(([re]) => re.test(rest)).map(([, day]) => day);
  const nths = NTH_RES.filter(([re]) => re.test(rest)).map(([, nth]) => nth);
  const base: ScheduleFields = {
    repeats: "none",
    days,
    nth: nths[0] ?? 1,
    date: found?.date ?? "",
    endDate: found?.endDate ?? "",
    ...findTimes(rest),
    text,
  };
  // The calendar can't place these on a day by itself.
  if (/\b(every other|bi-?weekly|bi-?monthly|alternat\w*|last|varies|tbd|tba|5th|fifth)\b/i.test(rest)) return base;
  const recurring = nths.length > 0 || /\b(every|each|weekly|\w+days)\b/i.test(rest);
  // "Every Saturday starting December 5", sent in late December, has already
  // started: the guessed next December would hide it for a year.
  if (found && recurring && found.yearGuessed && found.date.slice(0, 4) > today.slice(0, 4)) {
    const months = (Number(found.date.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(found.date.slice(5, 7)) - Number(today.slice(5, 7));
    if (months > 6) base.date = "";
  }
  if (nths.length > 0) return { ...base, repeats: nths.length === 1 && days.length === 1 ? "monthly" : "none" };
  if (found && !recurring) return { ...base, repeats: "once" };
  if (/\bmonthly|month\b/i.test(rest)) return base;
  if (days.length > 0) return { ...base, repeats: "weekly" };
  return base;
}

function clock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function longDate(ymd: string): string {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** The schedule line visitors see, in the same style as the hand-made listings. */
export function scheduleLine(s: ScheduleFields): string {
  const time = s.startTime ? `, ${clock(s.startTime)}${s.endTime ? ` - ${clock(s.endTime)}` : ""}` : "";
  if (s.repeats === "weekly" && s.days.length > 0) {
    const days = DAYS.filter((d) => s.days.includes(d));
    const names = days.length > 1 ? `${days.slice(0, -1).join(", ")} and ${days[days.length - 1]}` : days[0];
    return `Every ${names}${time}`;
  }
  if (s.repeats === "monthly" && s.days.length > 0) {
    return `Every ${["1st", "2nd", "3rd", "4th"][s.nth - 1]} ${s.days[0]} of the month${time}`;
  }
  if (s.repeats === "once" && s.date) {
    return `${longDate(s.date)}${s.endDate ? ` to ${longDate(s.endDate)}` : ""}${time}`;
  }
  return s.text;
}

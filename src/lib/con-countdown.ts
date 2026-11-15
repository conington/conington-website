/**
 * Days until CONington 2027 opens on October 8.
 * The count is the whole-day difference between today's America/New_York
 * calendar date and 2027-10-08, so it changes at local midnight in both
 * EST and EDT. A fixed UTC offset would tick at 11pm while New York is on
 * standard time.
 */

export const CONINGTON_TIME_ZONE = "America/New_York";

const DAY_MS = 86_400_000;
const OPENING_DAY = Date.UTC(2027, 9, 8);

const nyDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: CONINGTON_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const nyWallFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: CONINGTON_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function newYorkCalendarDay(now = Date.now()): { year: number; month: number; day: number } {
  const parts = nyDateFormat.formatToParts(new Date(now));
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

function zoneOffsetMs(utcMs: number): number {
  const parts = nyWallFormat.formatToParts(new Date(utcMs));
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "0";
  const hour = pick("hour") === "24" ? "0" : pick("hour");
  const wallAsUtc = Date.UTC(
    Number(pick("year")),
    Number(pick("month")) - 1,
    Number(pick("day")),
    Number(hour),
    Number(pick("minute")),
    Number(pick("second")),
  );
  return wallAsUtc - utcMs;
}

/** UTC instant of midnight at the start of a New York calendar day. */
function newYorkMidnightUtc(year: number, month: number, day: number): number {
  const wallAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  let utc = wallAsUtc - zoneOffsetMs(wallAsUtc);
  utc = wallAsUtc - zoneOffsetMs(utc);
  return utc;
}

/** "Day to go" only when exactly one New York calendar day remains. */
export function daysToGoLabel(days: number): "Day to go" | "Days to go" {
  return days === 1 ? "Day to go" : "Days to go";
}

/** Whole New York calendar days from today through October 7, 2027. */
export function daysUntilConington(now = Date.now()): number {
  const { year, month, day } = newYorkCalendarDay(now);
  const today = Date.UTC(year, month - 1, day);
  const diff = OPENING_DAY - today;
  if (diff <= 0) return 0;
  return Math.round(diff / DAY_MS);
}

/** Milliseconds until the next America/New_York midnight, when the count drops. */
export function timeUntilNextDayCount(now = Date.now()): number {
  const { year, month, day } = newYorkCalendarDay(now);
  const tomorrow = new Date(Date.UTC(year, month - 1, day) + DAY_MS);
  const nextMidnight = newYorkMidnightUtc(
    tomorrow.getUTCFullYear(),
    tomorrow.getUTCMonth() + 1,
    tomorrow.getUTCDate(),
  );
  return Math.max(nextMidnight - now, 0);
}

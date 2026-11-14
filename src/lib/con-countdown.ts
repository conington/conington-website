/** CONington 2027 opens at midnight at the start of October 8, America/New_York. */

export const CONINGTON_TIME_ZONE = "America/New_York";

const DAY_MS = 86_400_000;

const wallTimeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: CONINGTON_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function zoneOffsetMs(utcMs: number): number {
  const parts = wallTimeFormat.formatToParts(new Date(utcMs));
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

/** UTC instant for a wall-clock time in America/New_York. */
export function coningtonStartUtc(): number {
  const wallAsUtc = Date.UTC(2027, 9, 8, 0, 0, 0);
  let utc = wallAsUtc - zoneOffsetMs(wallAsUtc);
  utc = wallAsUtc - zoneOffsetMs(utc);
  return utc;
}

/** Whole days remaining until opening midnight. Computed from `now`, never from a build stamp. */
export function daysUntilConington(now = Date.now()): number {
  const diff = coningtonStartUtc() - now;
  if (diff <= 0) return 0;
  return Math.ceil(diff / DAY_MS);
}

/** Milliseconds until the displayed day count next changes. */
export function timeUntilNextDayCount(now = Date.now()): number {
  const diff = coningtonStartUtc() - now;
  if (diff <= 0) return DAY_MS;
  const partial = diff % DAY_MS;
  return partial === 0 ? DAY_MS : partial;
}

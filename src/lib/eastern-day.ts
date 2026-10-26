/** Calendar day in America/New_York, as YYYY-MM-DD. */
export function easternCalendarDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Leading YYYY-MM-DD of an ISO-like timestamp, without shifting time zones. */
export function eventCalendarDay(iso: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(iso);
  return match ? match[1] : "";
}

/**
 * A one-time event stays visible through the end of its last calendar day
 * in America/New_York. No date means it is recurring and always current.
 */
export function datedEventIsCurrent(
  end: string | null | undefined,
  today = easternCalendarDay(),
): boolean {
  if (!end) return true;
  const day = eventCalendarDay(end);
  if (!day) return true;
  return day >= today;
}

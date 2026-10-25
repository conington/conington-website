export function easternTimestamp(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}:${pick("second")} ${pick("timeZoneName")}`;
}

export function parseSinceParam(value: string | null): { ok: true; sinceMs: number | null } | { ok: false } {
  if (value == null || value.trim() === "") return { ok: true, sinceMs: null };
  const sinceMs = Date.parse(value);
  if (Number.isNaN(sinceMs)) return { ok: false };
  return { ok: true, sinceMs };
}

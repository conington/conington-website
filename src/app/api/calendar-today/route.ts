import { getCalendarListings } from "@/lib/calendar-listings";
import { COVERED_AREAS } from "@/lib/covered-areas";
import { easternCalendarDay } from "@/lib/eastern-day";
import { listingTimes } from "@/lib/listing-tags";
import { buildDigest } from "@/lib/weekly-digest";
import type { Listing } from "@/data/gaming-listings";

// Today's game nights near one covered town, for the Android "Today near
// you" home screen widget. Read-only, no personal data: the widget sends
// only the town it shows.
export const dynamic = "force-dynamic";

const MILES = 30;
const MAX_ITEMS = 6;

function timeLabel(listing: Listing): string {
  const times = listingTimes(listing);
  if (!times || times.start <= 0) return "Today";
  const h = Math.floor(times.start / 60) % 24;
  const m = times.start % 60;
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const area = COVERED_AREAS.find((a) => a.slug === url.searchParams.get("town")) ?? COVERED_AREAS[0];
  const today = easternCalendarDay();
  const digest = buildDigest(await getCalendarListings(), area, MILES, today);
  const items = digest.days[0]?.date === today ? digest.days[0].items : [];
  return Response.json(
    {
      town: area.slug,
      city: area.city,
      date: today,
      total: items.length,
      towns: COVERED_AREAS.map((a) => ({ slug: a.slug, city: a.city })),
      items: items.slice(0, MAX_ITEMS).map((l) => ({
        id: l.id,
        time: timeLabel(l),
        name: l.name,
        place: l.venue ? `${l.venue}, ${l.city}` : l.city,
        url: `https://conington.org/gaming-calendar?listing=${encodeURIComponent(l.id)}`,
      })),
    },
    { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } },
  );
}

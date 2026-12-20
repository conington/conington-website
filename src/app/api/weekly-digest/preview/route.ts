import { getCalendarListings } from "@/lib/calendar-listings";
import { COVERED_AREAS } from "@/lib/covered-areas";
import { easternCalendarDay } from "@/lib/eastern-day";
import { buildDigest, digestHtml } from "@/lib/weekly-digest";

// A look at what "This Week Near Me" would send for one town. It shows the
// email in the browser and sends nothing. Not linked from the site.
export const dynamic = "force-dynamic";

const MILES = [10, 20, 30, 50];

export async function GET(request: Request) {
  const url = new URL(request.url);
  const area = COVERED_AREAS.find((a) => a.slug === url.searchParams.get("town")) ?? COVERED_AREAS[0];
  const asked = Number(url.searchParams.get("miles"));
  const miles = MILES.includes(asked) ? asked : 30;
  const digest = buildDigest(await getCalendarListings(), area, miles, easternCalendarDay());
  return new Response(digestHtml(digest), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

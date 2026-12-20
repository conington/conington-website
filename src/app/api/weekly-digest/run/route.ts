import { getCalendarListings } from "@/lib/calendar-listings";
import { COVERED_AREAS } from "@/lib/covered-areas";
import { easternCalendarDay } from "@/lib/eastern-day";
import { buildDigest, weeklyDigestEnabled } from "@/lib/weekly-digest";

// The weekly job for "This Week Near Me". Off unless WEEKLY_DIGEST_ENABLED
// is "1" and WEEKLY_DIGEST_GROUP_ID is set, and it needs the CRON_SECRET
// that Vercel Cron sends. Even when on, it only builds each town's digest
// and reports the counts: it never sends. Creating the Sender campaign as
// a draft gets wired in once the Sender list exists and Shaun says go, so
// it can be tested against the real account first.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!weeklyDigestEnabled()) {
    return Response.json({ status: "off" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  const listings = await getCalendarListings();
  const start = easternCalendarDay();
  const towns = COVERED_AREAS.map((area) => {
    const d = buildDigest(listings, area, 30, start);
    return { town: area.slug, nights: d.total };
  });
  return Response.json({ status: "built", start, towns, sent: 0 });
}

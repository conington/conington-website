import type { NextRequest } from "next/server";
import { getCalendarListings } from "@/lib/calendar-listings";
import { renderListingCard, type CardSize } from "@/lib/calendar-card";

// GET /api/calendar-card?listing=<id>&size=og|story
// A picture of one current listing, for link previews and for posting.
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("listing") ?? "";
  const size: CardSize = request.nextUrl.searchParams.get("size") === "story" ? "story" : "og";
  if (!/^[\w-]{1,120}$/.test(id)) return new Response("Not found", { status: 404 });
  const listing = (await getCalendarListings()).find((l) => l.id === id);
  if (!listing) return new Response("Not found", { status: 404 });
  return renderListingCard(listing, size);
}

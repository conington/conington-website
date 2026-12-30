import { NextRequest, NextResponse } from "next/server";
import { geocodePlace } from "@/lib/geocode";

// Turns a free-text location (city, ZIP, address) into lat/lng. Proxied
// server-side so OpenStreetMap gets a proper identifying User-Agent without
// exposing anything from the browser, and so we're not making this call from
// every client directly against Nominatim's shared public server.
export async function GET(req: NextRequest) {
  const location = req.nextUrl.searchParams
    .get("location")
    ?.trim()
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ");
  if (!location) {
    return NextResponse.json({ error: "Missing location" }, { status: 400 });
  }
  const point = await geocodePlace(location);
  return NextResponse.json(point ? { found: true, ...point } : { found: false });
}

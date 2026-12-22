import { NextRequest, NextResponse } from "next/server";
import { lookupUsPlace } from "@/lib/us-places";

// Turns a free-text location (city, ZIP, address) into lat/lng using
// OpenStreetMap's free Nominatim service -- no API key needed. Proxied
// server-side so we can send a proper identifying User-Agent (Nominatim's
// usage policy requires one) without exposing anything from the browser,
// and so we're not making this call from every client directly against
// Nominatim's shared public server.

const NOMINATIM_HEADERS = {
  // Identifies this site to Nominatim per their usage policy -- no personal
  // contact info, just the site URL.
  "User-Agent": "CONingtonWebsite/1.0 (https://conington.org)",
};

async function nominatimSearch(url: string): Promise<{ lat: string; lon: string }[] | null> {
  const res = await fetch(url, { headers: NOMINATIM_HEADERS, cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export async function GET(req: NextRequest) {
  const location = req.nextUrl.searchParams
    .get("location")
    ?.trim()
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ");
  if (!location) {
    return NextResponse.json({ error: "Missing location" }, { status: 400 });
  }

  // Any US ZIP or "Town, ST" is answered from the bundled USPS list first.
  const local = lookupUsPlace(location);
  if (local) return NextResponse.json({ found: true, lat: local.lat, lng: local.lng });

  try {
    // A bare 5-digit ZIP (optionally with a -1234 suffix) is ambiguous as a
    // free-text query -- Nominatim can match it to an unrelated place
    // anywhere in the world (e.g. a street number or a postcode in another
    // country). Use the structured postalcode+country search instead, which
    // reliably resolves it as a US ZIP code.
    const zipMatch = location.match(/^(\d{5})(-\d{4})?$/);
    const url = zipMatch
      ? `https://nominatim.openstreetmap.org/search?format=json&limit=1&postalcode=${zipMatch[1]}&country=us`
      : `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(location)}`;

    const data = await nominatimSearch(url);
    if (!data?.[0]) {
      return NextResponse.json({ found: false });
    }
    return NextResponse.json({
      found: true,
      lat: parseFloat(data[0].lat),
      lng: parseFloat(data[0].lon),
    });
  } catch {
    return NextResponse.json({ found: false });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { milesToMeters } from "@/lib/geo";

// Server-side only -- keeps the Google Places API key out of the browser.
// Set GOOGLE_PLACES_API_KEY in Vercel's project environment variables.
// Until that's set, this route reports { available: false } and
// GamingSearchExperience falls back to plain outbound links so the page
// still works.

export type PlaceResult = {
  id: string;
  name: string;
  address: string;
  mapsUrl: string;
  rating?: number;
  ratingCount?: number;
};

async function searchPlaces(
  query: string,
  apiKey: string,
  center: { lat: number; lng: number } | null,
  radiusMiles: number,
): Promise<PlaceResult[]> {
  const body: Record<string, unknown> = { textQuery: query, maxResultCount: 5 };
  // Bias/restrict to the chosen radius when we know where the search is
  // centered (i.e. the location successfully geocoded).
  if (center) {
    body.locationBias = {
      circle: {
        center: { latitude: center.lat, longitude: center.lng },
        radius: milesToMeters(radiusMiles),
      },
    };
  }

  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.rating,places.userRatingCount",
    },
    body: JSON.stringify(body),
    // Always hit Google fresh -- this is a live lookup, not content we own.
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Places API error ${res.status}`);
  }

  const data = await res.json();
  const places = Array.isArray(data.places) ? data.places : [];

  return places.map(
    (p: {
      id: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      googleMapsUri?: string;
      rating?: number;
      userRatingCount?: number;
    }) => ({
      id: p.id,
      name: p.displayName?.text ?? "Unknown",
      address: p.formattedAddress ?? "",
      mapsUrl: p.googleMapsUri ?? "",
      rating: p.rating,
      ratingCount: p.userRatingCount,
    }),
  );
}

export async function GET(req: NextRequest) {
  const location = req.nextUrl.searchParams.get("location")?.trim();
  if (!location) {
    return NextResponse.json({ error: "Missing location" }, { status: 400 });
  }
  const lat = req.nextUrl.searchParams.get("lat");
  const lng = req.nextUrl.searchParams.get("lng");
  const center = lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : null;
  const radiusMiles = parseFloat(req.nextUrl.searchParams.get("radius") ?? "50") || 50;

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ available: false });
  }

  try {
    const [stores, bars] = await Promise.all([
      searchPlaces(`tabletop game store near ${location}`, apiKey, center, radiusMiles),
      searchPlaces(
        `board game bar or board game cafe near ${location}`,
        apiKey,
        center,
        radiusMiles,
      ),
    ]);
    return NextResponse.json({ available: true, stores, bars });
  } catch (err) {
    console.error("Places API request failed:", err);
    return NextResponse.json({ available: false, error: true });
  }
}

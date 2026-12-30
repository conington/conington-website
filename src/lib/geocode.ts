import { lookupUsPlace, type Point } from "@/lib/us-places";

// Turns a place into a point: any US ZIP or "Town, ST" from the bundled USPS
// list first, then OpenStreetMap's free Nominatim service for the rest.

const NOMINATIM_HEADERS = {
  // Identifies this site to Nominatim per their usage policy -- no personal
  // contact info, just the site URL.
  "User-Agent": "CONingtonWebsite/1.0 (https://conington.org)",
};

export async function geocodePlace(location: string): Promise<Point | null> {
  const local = lookupUsPlace(location);
  if (local) return local;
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
    const res = await fetch(url, {
      headers: NOMINATIM_HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { lat: string; lon: string }[];
    if (!data?.[0]) return null;
    const point = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    return Number.isFinite(point.lat) && Number.isFinite(point.lng) ? point : null;
  } catch {
    return null;
  }
}

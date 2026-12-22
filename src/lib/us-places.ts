import { lookup, lookupByName, search } from "@bluehive/zipcodes";
import { normalize as normalizeState } from "@bluehive/zipcodes/states";
import { COVERED_AREAS } from "@/lib/covered-areas";
import { haversineMiles } from "@/lib/geo";

// Turns a US ZIP or "Town, ST" into a point using the USPS ZIP list bundled
// with @bluehive/zipcodes (every US ZIP with its center). No outside service,
// so it can't be slow, rate-limited or down. Anything it can't read (street
// addresses, places with no post office) returns null and goes to
// OpenStreetMap instead.

export type Point = { lat: number; lng: number };

function center(list: { latitude: number; longitude: number }[]): Point | null {
  if (list.length === 0) return null;
  const lat = list.reduce((sum, z) => sum + z.latitude, 0) / list.length;
  const lng = list.reduce((sum, z) => sum + z.longitude, 0) / list.length;
  return { lat, lng };
}

// "St. Marys" and "Saint Marys", "Mt Orab" and "Mount Orab", "Ft Thomas"
// and "Fort Thomas" are the same town.
function spellings(city: string): string[] {
  const out = new Set([city]);
  const swaps: [RegExp, string][] = [
    [/^st\.?\s+/i, "Saint "],
    [/^saint\s+/i, "St "],
    [/^saint\s+/i, "St. "],
    [/^mt\.?\s+/i, "Mount "],
    [/^mount\s+/i, "Mt "],
    [/^ft\.?\s+/i, "Fort "],
    [/^fort\s+/i, "Ft "],
  ];
  for (const [from, to] of swaps) if (from.test(city)) out.add(city.replace(from, to));
  return [...out];
}

function townInState(city: string, state: string): Point | null {
  for (const name of spellings(city)) {
    const found = center(lookupByName(name, state));
    if (found) return found;
  }
  return null;
}

// A town typed with no state only counts when it's close to an area we
// cover. Otherwise a suburb with no post office of its own ("Ludlow",
// "Fort Mitchell") would land in a far-off town of the same name; those
// go to OpenStreetMap instead.
const NO_STATE_MAX_MILES = 60;

function nearestToUs(points: Point[]): Point | null {
  let best: { point: Point; miles: number } | null = null;
  for (const point of points) {
    const miles = Math.min(...COVERED_AREAS.map((a) => haversineMiles(point.lat, point.lng, a.lat, a.lng)));
    if (!best || miles < best.miles) best = { point, miles };
  }
  return best && best.miles <= NO_STATE_MAX_MILES ? best.point : null;
}

// A town typed with no state: when several states have one, take the one
// closest to the areas we cover, since that's almost always who's searching.
function townAnywhere(city: string): Point | null {
  for (const name of spellings(city)) {
    const matches = search(name, { limit: 1000 }).filter((m) => m.city.toLowerCase() === name.toLowerCase());
    const points = matches
      .map((m) => center(m.zips.map((z) => lookup(z)).filter((z): z is NonNullable<typeof z> => Boolean(z))))
      .filter((p): p is Point => p !== null);
    if (points.length) return nearestToUs(points);
  }
  return null;
}

export function lookupUsPlace(raw: string): Point | null {
  const text = raw
    .trim()
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ")
    .replace(/(?:,\s*|\s+)(usa|us|united states)$/i, "");
  if (!text) return null;

  // A ZIP on its own, or at the end ("Cynthiana, KY 41031"). A 5-digit
  // number anywhere else is likely a house number, so that goes to
  // OpenStreetMap.
  const zipMatch = text.match(/^(.*?)[,\s]*\b(\d{5})(?:-\d{4})?$/);
  if (zipMatch) {
    const z = lookup(zipMatch[2]);
    if (!z) return null;
    const before = zipMatch[1].trim();
    if (before) {
      // A state typed with the ZIP has to agree with it.
      const typedState = normalizeState(before.split(/[,\s]+/).pop() ?? "");
      if (typedState && typedState !== z.state) return null;
      if (/\d/.test(before)) return null; // a street address
    }
    return { lat: z.latitude, lng: z.longitude };
  }
  if (/\d/.test(text)) return null;

  // Just a state ("Ohio"): let OpenStreetMap place the state itself.
  if (text.length > 2 && normalizeState(text)) return null;

  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const state = normalizeState(parts[parts.length - 1]);
    // "Covington, Kenton County, KY": the town is the first part.
    if (state) return townInState(parts[0], state);
    return null;
  }

  // No comma: "Cynthiana KY", "Cynthiana Kentucky", "Bowling Green" or "Cynthiana".
  const words = text.split(" ");
  for (let n = Math.min(3, words.length - 1); n >= 1; n--) {
    const state = normalizeState(words.slice(-n).join(" "));
    const found = state ? townInState(words.slice(0, -n).join(" "), state) : null;
    if (found) return found;
  }
  return townAnywhere(text);
}

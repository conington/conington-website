// Small geo helpers shared by the Gaming Calendar's distance filtering and
// the nationwide search's radius restriction.

const EARTH_RADIUS_MILES = 3958.8;

/** Great-circle distance between two lat/lng points, in miles. */
export function haversineMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_MILES * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function milesToMeters(miles: number): number {
  return miles * 1609.34;
}

// Covington, KY city center -- used as the anchor point for deciding
// whether a search falls inside the local coverage area.
export const COVINGTON_KY = { lat: 39.0831712, lng: -84.5107548 };

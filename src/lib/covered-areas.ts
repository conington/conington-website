// Centers of the areas with hand-researched listings. Used to point
// someone in an uncovered town at the closest one, and for the city guide
// pages at /gaming-calendar/<slug>.
export const COVERED_AREAS = [
  { slug: "covington", city: "Covington, KY", lat: 39.0837, lng: -84.5086 },
  { slug: "cincinnati", city: "Cincinnati, OH", lat: 39.1031, lng: -84.512 },
  { slug: "columbus", city: "Columbus, OH", lat: 39.9612, lng: -82.9988 },
  { slug: "indianapolis", city: "Indianapolis, IN", lat: 39.7684, lng: -86.1581 },
  { slug: "louisville", city: "Louisville, KY", lat: 38.2527, lng: -85.7585 },
  { slug: "dayton", city: "Dayton, OH", lat: 39.7589, lng: -84.1916 },
  { slug: "lexington", city: "Lexington, KY", lat: 38.0406, lng: -84.5037 },
  { slug: "nashville", city: "Nashville, TN", lat: 36.1627, lng: -86.7816 },
  { slug: "little-rock", city: "Little Rock, AR", lat: 34.7465, lng: -92.2896 },
  { slug: "pittsburgh", city: "Pittsburgh, PA", lat: 40.4406, lng: -79.9959 },
] as const;

export type CoveredArea = (typeof COVERED_AREAS)[number];

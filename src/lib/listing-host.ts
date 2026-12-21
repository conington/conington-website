import type { Listing } from "@/data/gaming-listings";

// Who runs a listing, so a visitor can follow a store or group and see all
// of its nights, including ones added later. Live and Meetup items carry
// `host`; hand-made listings work it out from the name:
//   "Capstone Games -- Open Gaming (Board Again Gaming)" -> "Capstone Games"
//   "Friday Night Crusades (Troll Lord Games)"           -> "Troll Lord Games"
//   "Dice on Draft"                                      -> "Dice on Draft"
export type ListingHost = { key: string; label: string };

export function hostOf(listing: Pick<Listing, "name" | "host">): ListingHost {
  let label = listing.host?.trim() || "";
  if (!label) {
    const name = listing.name.trim();
    const dash = name.indexOf(" -- ");
    const paren = name.match(/\(([^()]+)\)\s*$/);
    label = dash > 0 ? name.slice(0, dash).trim() : paren ? paren[1].trim() : name;
  }
  return { key: hostKey(label), label };
}

export function hostKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

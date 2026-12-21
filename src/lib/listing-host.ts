import type { Listing } from "@/data/gaming-listings";

// Who runs a listing, so a visitor can follow a store or group and see all
// of its nights, including ones added later. The calendar page fills in
// `host` for every listing (withHosts below); hostOf is the fallback:
//   explicit `host`                                       -> as written
//   CONington-hosted                                      -> "CONington"
//   "Capstone Games -- Open Gaming (Board Again Gaming)"  -> "Capstone Games"
//   anything else                                         -> its own name (keyed with its city)
// A trailing "(...)" is NOT used: in this data it is as often a city or a
// parent org ("(Amtgard)") as the store itself.
export type ListingHost = { key: string; label: string };

type HostFields = Pick<Listing, "name" | "host" | "coningtonHosted" | "city">;

function nameHost(listing: HostFields): string {
  if (listing.host?.trim()) return listing.host.trim();
  if (listing.coningtonHosted) return "CONington";
  const name = listing.name.trim();
  const dash = name.indexOf(" -- ");
  return dash > 0 ? name.slice(0, dash).trim() : name;
}

export function hostOf(listing: HostFields): ListingHost {
  const label = nameHost(listing);
  // A listing known only by its own name ("Board Game Night") is tied to
  // its town too, so two different "Board Game Night"s never merge.
  const ownName = !listing.host?.trim() && !listing.coningtonHosted && !listing.name.includes(" -- ");
  return { key: hostKey(ownName ? `${label} ${listing.city}` : label), label };
}

export function hostKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The Meetup group a link points at (meetup.com/<group>/...), if any. */
function meetupGroup(link: string): string | null {
  const match = link.match(/^https:\/\/(?:www\.)?meetup\.com\/([\w-]+)(?:[/?#]|$)/i);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Sets `host` on every listing. Nights posted on the same Meetup group
 * (each with its own title, like "OSE Campaign: Arden Vul") share the
 * group's own listing name, found among `directory` (all hand-made
 * listings, including ones hidden because their Meetup dates came through).
 */
export function withHosts(listings: Listing[], directory: Listing[]): Listing[] {
  const groupNames = new Map<string, string>();
  for (const listing of directory) {
    const group = meetupGroup(listing.link);
    // The group's own listing links to the group page, not one event.
    if (group && !/\/events\/./i.test(listing.link) && !groupNames.has(group)) {
      groupNames.set(group, nameHost(listing));
    }
  }
  return listings.map((listing) => {
    if (listing.host?.trim() || listing.coningtonHosted || listing.name.includes(" -- ")) {
      return { ...listing, host: nameHost(listing) };
    }
    // Only single-event links: a listing that links to the group page is
    // its own entry (a store that hosts the group keeps its own name).
    const group = /\/events\/./i.test(listing.link) ? meetupGroup(listing.link) : null;
    const groupName = group ? groupNames.get(group) : undefined;
    return groupName ? { ...listing, host: groupName } : listing;
  });
}

/** URL slug for a host's page: /gaming-calendar/group/<slug>. */
export function hostSlug(key: string): string {
  return key.replace(/ /g, "-");
}

export function hostPageHref(key: string): string {
  return `/gaming-calendar/group/${hostSlug(key)}`;
}

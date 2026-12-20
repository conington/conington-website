"use client";

import { useState } from "react";
import type { Listing } from "@/data/gaming-listings";
import { canAddToCalendar, downloadIcs } from "@/lib/calendar-ics";
import { useSavedListings } from "@/lib/calendar-saved";
import { listingShareUrl, shareLink } from "@/lib/calendar-url";

// Save, Add to calendar, and Share for one listing. Sits below the card's
// link (never inside it, since a button can't live inside a link).
// Opens Google Maps (the app on phones) with the venue as the destination.
// A listing with no venue or exact spot gets no button: a city alone is
// not somewhere to drive to.
function directionsUrl(listing: Listing): string | null {
  const params = new URLSearchParams({ api: "1" });
  if (listing.lat != null && listing.lng != null) params.set("destination", `${listing.lat},${listing.lng}`);
  else if (listing.venue) params.set("destination", `${listing.venue}, ${listing.city}`);
  else return null;
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function discordUrl(listing: Listing): string | null {
  const link = listing.discord;
  return link && /^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+\/?$/i.test(link) ? link : null;
}

export function ListingActions({ listing, compact = false }: { listing: Listing; compact?: boolean }) {
  const { isSaved, toggle } = useSavedListings();
  const [note, setNote] = useState<string | null>(null);
  const saved = isSaved(listing.id);

  async function share() {
    const result = await shareLink(listing.name, listingShareUrl(listing.id));
    if (result === "copied") setNote("Link copied");
    else if (result === "failed") setNote("Couldn't share");
    else setNote(null);
    if (result !== "shared") setTimeout(() => setNote(null), 2500);
  }

  const button = `font-mono ${compact ? "text-[10px] px-2 py-1" : "text-[11px] px-2.5 py-1"} font-bold tracking-widest uppercase border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => toggle(listing.id)}
        aria-pressed={saved}
        className={`${button} ${
          saved ? "border-pink bg-pink text-paper" : "border-ink text-ink hover:border-pink hover:text-pink"
        }`}
      >
        {saved ? "Saved" : "Save"}
      </button>
      {canAddToCalendar(listing) && (
        <button
          type="button"
          onClick={() => downloadIcs(listing)}
          className={`${button} border-ink text-ink hover:border-pink hover:text-pink`}
        >
          Add to calendar
        </button>
      )}
      {directionsUrl(listing) && (
        <a
          href={directionsUrl(listing)!}
          target="_blank"
          rel="noopener noreferrer"
          className={`${button} border-ink text-ink hover:border-pink hover:text-pink`}
        >
          Directions
        </a>
      )}
      {discordUrl(listing) && (
        <a
          href={discordUrl(listing)!}
          target="_blank"
          rel="noopener noreferrer"
          className={`${button} border-ink text-ink hover:border-pink hover:text-pink`}
        >
          Discord
        </a>
      )}
      <button
        type="button"
        onClick={share}
        className={`${button} border-ink text-ink hover:border-pink hover:text-pink`}
      >
        Share
      </button>
      {note && (
        <span role="status" className="font-mono text-[10px] tracking-wide text-ink/60 uppercase">
          {note}
        </span>
      )}
    </div>
  );
}

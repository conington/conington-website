"use client";

import { useState, type ReactNode } from "react";
import type { Listing } from "@/data/gaming-listings";
import { canAddToCalendar, downloadIcs } from "@/lib/calendar-ics";
import { useFollowedHosts, useSavedListings } from "@/lib/calendar-saved";
import { hostOf } from "@/lib/listing-host";
import { countableNight, useGoing } from "@/lib/calendar-going-client";
import { listingShareUrl, shareLink } from "@/lib/calendar-url";

// Save, Add to calendar, and Share for one listing. Sits below the card's
// link (never inside it, since a button can't live inside a link).
// Opens Google Maps (the app on phones) to the listing's venue. Only for a
// real, fixed venue: city-only listings, Meetup events (whose pin is the
// group's home area) and venues that move ("location may vary") get none.
const NOT_A_FIXED_VENUE = /\b(var(y|ies)|rotat|various|tb[ad]|online|virtual|discord|see )/i;

function directionsUrl(listing: Listing): string | null {
  const venue = listing.venue?.trim();
  if (!venue || NOT_A_FIXED_VENUE.test(venue)) return null;
  const params = new URLSearchParams({ api: "1" });
  params.set(
    "destination",
    listing.lat != null && listing.lng != null ? `${listing.lat},${listing.lng}` : `${venue}, ${listing.city}`,
  );
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function discordUrl(listing: Listing): string | null {
  const link = listing.discord;
  return link && /^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+\/?$/i.test(link) ? link : null;
}

/** The visitor's local calendar day (YYYY-MM-DD) of a dated listing. */
function localDay(iso: string | undefined): string | null {
  if (!iso) return null;
  // A bare date is already the night; new Date() would read it as UTC midnight.
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ListingActions({
  listing,
  compact = false,
  on,
  dark = false,
  details,
}: {
  listing: Listing;
  compact?: boolean;
  /** On a black card: cream outlines instead of black. */
  dark?: boolean;
  /** Extra lines (who runs it, notes, when it was checked) shown with More. */
  details?: ReactNode;
  /** The night this card stands for (YYYY-MM-DD), when it sits under a day. */
  on?: string;
}) {
  const { isSaved, toggle } = useSavedListings();
  const [note, setNote] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const saved = isSaved(listing.id);
  const follows = useFollowedHosts();
  // Conventions run for days and sell their own badges, so no count there.
  const day = listing.category === "convention" ? null : (on ?? localDay(listing.date));
  const night = countableNight(day);
  const going = useGoing(listing.id, night);
  // Conventions are one-off events, so there's nobody to follow.
  const host = listing.category === "convention" ? null : hostOf(listing);
  const following = host ? follows.isFollowing(host.key) : false;

  function flash(text: string) {
    setNote(text);
    setTimeout(() => setNote((current) => (current === text ? null : current)), 2500);
  }

  function toggleFollow() {
    if (!host) return;
    follows.toggle(host.key);
    flash(following ? `Stopped following ${host.label}` : `Following ${host.label}`);
  }

  async function share() {
    const result = await shareLink(listing.name, listingShareUrl(listing.id));
    if (result === "copied") setNote("Link copied");
    else if (result === "failed") setNote("Couldn't share");
    else setNote(null);
    if (result !== "shared") setTimeout(() => setNote(null), 2500);
  }

  // Phones get tighter letter spacing so a row of buttons fits.
  // Every button is a full 48px tap target, except the compact row on a
  // banner, which sits beside a bigger main button.
  const button = `inline-flex items-center justify-center font-display ${compact ? "text-xs px-2.5 min-h-9" : "text-base px-3.5 min-h-12"} tracking-widest uppercase whitespace-nowrap border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink`;

  const plain = dark
    ? `${button} border-paper/50 text-paper hover:border-paper hover:bg-paper hover:text-ink`
    : `${button} border-ink text-ink hover:border-pink hover:text-pink`;
  const pressed = dark ? "border-paper bg-paper text-ink" : "border-ink bg-ink text-paper";
  const directions = directionsUrl(listing);
  const discord = discordUrl(listing);
  const showGoing = Boolean(night && going.ready);
  // One main action beside Save; everything else waits behind More, so a
  // card is never a wall of buttons on a phone.
  const main: "going" | "directions" | "calendar" | "share" = showGoing
    ? "going"
    : directions
      ? "directions"
      : canAddToCalendar(listing)
        ? "calendar"
        : "share";

  const goingButton = (
    <button
      type="button"
      onClick={async () => {
        const wasGoing = going.mine;
        if (!(await going.toggle())) flash("Couldn't save that");
        else if (!wasGoing) flash("Counted. Check with the host for tickets or sign-ups");
      }}
      aria-pressed={going.mine}
      title="An anonymous count for other players. Not an RSVP: check with the host for tickets or sign-ups."
      className={going.mine ? `${button} ${pressed}` : plain}
    >
      {going.mine ? "You're going" : "I'm going"}
      {going.count > 0 && ` (${going.count})`}
    </button>
  );
  const directionsLink = directions && (
    <a href={directions} target="_blank" rel="noopener noreferrer" className={plain}>
      Directions
    </a>
  );
  const calendarButton = canAddToCalendar(listing) && (
    <button type="button" onClick={() => downloadIcs(listing)} aria-label="Add to calendar" className={plain}>
      <span className="sm:hidden">Calendar</span>
      <span className="hidden sm:inline">Add to calendar</span>
    </button>
  );
  const shareButton = (
    <button type="button" onClick={share} className={plain}>
      Share
    </button>
  );

  return (
    <div className="flex flex-col gap-1.5 sm:gap-2">
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => toggle(listing.id)}
          aria-pressed={saved}
          className={saved ? `${button} ${pressed}` : plain}
        >
          {saved ? "Saved" : "Save"}
        </button>
        {main === "going" && goingButton}
        {main === "directions" && directionsLink}
        {main === "calendar" && calendarButton}
        {main === "share" && shareButton}
        <button
          type="button"
          onClick={() => setMore((open) => !open)}
          aria-expanded={more}
          aria-label={more ? `Fewer options for ${listing.name}` : `More options for ${listing.name}`}
          className={`${button} ${dark ? "border-paper/25 text-paper/70 hover:border-paper hover:text-paper" : "border-ink/40 text-ink/70 hover:border-ink hover:text-ink"}`}
        >
          {more ? "Less" : "More"}
        </button>
        {note && (
          <span role="status" className={`font-mono text-xs tracking-wide uppercase ${dark ? "text-paper/70" : "text-ink/60"}`}>
            {note}
          </span>
        )}
      </div>
      {/* In the card's flow, not a pop-over, so it never covers other text. */}
      <div hidden={!more} className="flex flex-col gap-2">
      {details}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {host && (
          <button
            type="button"
            onClick={toggleFollow}
            aria-pressed={following}
            aria-label={`Follow ${host.label}`}
            title={`Follow ${host.label}: every night they run shows under Saved`}
            className={following ? `${button} ${pressed}` : plain}
          >
            {following ? "Following" : "Follow"}
          </button>
        )}
        {main !== "calendar" && calendarButton}
        {main !== "directions" && directionsLink}
        {discord && (
          <a href={discord} target="_blank" rel="noopener noreferrer" className={plain}>
            Discord
          </a>
        )}
        {main !== "share" && shareButton}
        <a
          href={`/api/calendar-card?listing=${encodeURIComponent(listing.id)}&size=story`}
          download={`${listing.id}.png`}
          aria-label={`Save an image of ${listing.name} to post`}
          title="A picture of this listing to post or send"
          className={plain}
        >
          Image
        </a>
      </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useMemo, useRef, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ListingActions } from "@/components/ListingActions";
import { GamingDirectory, ConventionCard, DistanceOriginContext, ListingRow } from "@/components/GamingDirectory";
import { SHOW_ALL_CONVENTIONS_EVENT, shareLink, updateCalendarUrl, type CalendarUrlState } from "@/lib/calendar-url";
import type { Listing } from "@/data/gaming-listings";
import { datedEventIsCurrent } from "@/lib/eastern-day";
import { COVINGTON_KY, haversineMiles } from "@/lib/geo";
import { COVERED_AREAS } from "@/lib/covered-areas";

const DEFAULT_LOCATION = "Covington, KY";
const RADIUS_OPTIONS = [10, 20, 30, 40, 50] as const;
const NEAR_ME_LABEL = "your location";
const NEAREST_AREA_MAX_MILES = 300;
// Phones show this many conventions before a "Show all" button, so the
// weekly calendar isn't pushed a dozen cards down the screen.
const PHONE_CONVENTION_LIMIT = 3;

// Fallback for when geocoding fails (Nominatim down, unrecognized location,
// etc.) -- without coordinates we can't measure distance, so guess from
// keywords instead of just defaulting to "not local."
const LOCAL_TERMS = [
  "covington",
  "cincinnati",
  "cincy",
  "newport",
  "hebron",
  "florence",
  "erlanger",
  "mason",
  "loveland",
  "west chester",
  "maineville",
  "northern kentucky",
  "nky",
  "louisville",
  "lexington",
  "columbus",
  "indianapolis",
  "indy",
  "dayton",
  "nashville",
  "hermitage",
  "madison",
  "franklin",
  "little rock",
  "north little rock",
  "jacksonville",
  "conway",
  "bryant",
  "sherwood",
  "hot springs",
  "pittsburgh",
  "monroeville",
  "squirrel hill",
];

function isLocalByKeyword(raw: string): boolean {
  const q = raw.trim().toLowerCase();
  if (!q) return true;
  const zip = q.match(/^\d{5}/)?.[0];
  if (
    zip &&
    (zip.startsWith("41") ||
      zip.startsWith("45") ||
      zip.startsWith("37") ||
      zip.startsWith("71") ||
      zip.startsWith("72") ||
      zip.startsWith("150") ||
      zip.startsWith("151") ||
      zip.startsWith("152"))
  )
    return true;
  return LOCAL_TERMS.some((t) => q.includes(t));
}

// Proper-cased names of the covered cities, used to auto-correct common
// typos (e.g. "Lousiville") before geocoding -- a misspelled city name can
// otherwise geocode to a real but totally unrelated place worldwide, which
// then (correctly, but unhelpfully) reports as out of coverage.
const KNOWN_CITIES = [
  "Covington",
  "Cincinnati",
  "Columbus",
  "Indianapolis",
  "Louisville",
  "Dayton",
  "Lexington",
  "Nashville",
  "Little Rock",
  "Pittsburgh",
];

const REAL_NEAR_MISSES = new Set(["pittsburg"]);

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

// If the location the user typed is a near-miss on one of the covered
// cities (typo, transposed letters, etc.), correct it to the real spelling
// before geocoding -- so a small typo doesn't silently fall through to
// "not covered" just because it happened to geocode to an unrelated place.
function correctCityTypo(raw: string): string {
  const trimmed = raw.trim();
  const [firstPart, ...rest] = trimmed.split(",");
  const candidate = firstPart.trim();
  if (!candidate || /^\d/.test(candidate)) return trimmed; // skip ZIPs
  // Real towns one letter off a covered city (Pittsburg, KS/CA/TX) are
  // not typos.
  if (REAL_NEAR_MISSES.has(candidate.toLowerCase())) return trimmed;

  let best: { city: string; dist: number } | null = null;
  for (const city of KNOWN_CITIES) {
    const dist = levenshtein(candidate.toLowerCase(), city.toLowerCase());
    if (dist > 0 && dist <= 2 && (!best || dist < best.dist)) best = { city, dist };
  }
  if (!best) return trimmed;
  return [best.city, ...rest].join(",");
}

type Props = {
  localListings: Listing[];
  nowIso: string;
  asOfDay: string;
  lastUpdatedText: string;
  /** Search, filters and shared listing read from the page URL. */
  initial?: CalendarUrlState;
};

function listingsNear(
  listings: Listing[],
  coords: { lat: number; lng: number },
  radius: number,
): boolean {
  return listings.some(
    (l) =>
      l.lat != null &&
      l.lng != null &&
      haversineMiles(coords.lat, coords.lng, l.lat, l.lng) <= radius,
  );
}

export function GamingSearchExperience({
  localListings,
  nowIso,
  asOfDay,
  lastUpdatedText,
  initial = {},
}: Props) {
  const startLabel = initial.location?.label ?? DEFAULT_LOCATION;
  const startRadius = initial.radius ?? 50;
  const [locationInput, setLocationInput] = useState(startLabel);
  const [submitted, setSubmitted] = useState(startLabel);
  const [radiusMiles, setRadiusMiles] = useState<number>(startRadius);
  const [justUpdated, setJustUpdated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(
    initial.location ? { lat: initial.location.lat, lng: initial.location.lng } : COVINGTON_KY,
  );
  const [isLocal, setIsLocal] = useState(() =>
    initial.location ? listingsNear(localListings, initial.location, startRadius) : true,
  );
  const [sharedId, setSharedId] = useState(initial.listing ?? null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [nearMeError, setNearMeError] = useState<string | null>(null);
  const [showAllConventions, setShowAllConventions] = useState(false);
  useEffect(() => {
    const open = () => setShowAllConventions(true);
    window.addEventListener(SHOW_ALL_CONVENTIONS_EVENT, open);
    return () => window.removeEventListener(SHOW_ALL_CONVENTIONS_EVENT, open);
  }, []);
  // Each search, Near me, or Reset bumps this. A lookup that finishes after
  // a newer one started is ignored, so the label and results always match.
  const requestId = useRef(0);

  const now = new Date(nowIso);

  async function runSearch(loc: string, radius: number) {
    const id = ++requestId.current;
    setLocating(false);
    setLoading(true);

    let coords: { lat: number; lng: number } | null = null;
    try {
      const res = await fetch(`/api/geocode?location=${encodeURIComponent(loc)}`);
      const data = await res.json();
      if (data.found) coords = { lat: data.lat, lng: data.lng };
    } catch {
      // geocoding failed -- fall through with coords = null
    }
    if (id !== requestId.current) return;
    setGeo(coords);
    updateCalendarUrl(
      coords && loc !== DEFAULT_LOCATION
        ? { loc, lat: coords.lat.toFixed(4), lng: coords.lng.toFixed(4) }
        : { loc: null, lat: null, lng: null },
    );

    // "Local" means we actually have real hand-researched listings near the
    // searched point -- not a fixed radius around one city. This is what
    // lets each newly-researched city (Louisville, Lexington, etc.) work
    // automatically as soon as its listings are added, with no per-city
    // code changes. Only counts listings with real coordinates -- the
    // handful without one (e.g. "Location TBD") don't count as "nearby."
    setIsLocal(computeIsLocal(coords, radius, loc));
    setLoading(false);
  }

  function computeIsLocal(
    coords: { lat: number; lng: number } | null,
    radius: number,
    loc: string,
  ): boolean {
    return coords ? listingsNear(localListings, coords, radius) : isLocalByKeyword(loc);
  }

  // Uses the phone's own location instead of a typed town. Nothing is sent
  // anywhere: distances are worked out on the device.
  function handleNearMe() {
    setNearMeError(null);
    if (!("geolocation" in navigator)) {
      setNearMeError("This browser can't share your location. Type a town or ZIP instead.");
      return;
    }
    const id = ++requestId.current;
    setLoading(false);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (id !== requestId.current) return;
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setGeo(coords);
        // A visitor's own location never goes into the address bar.
        updateCalendarUrl({ loc: null, lat: null, lng: null });
        setLocationInput("");
        setSubmitted(NEAR_ME_LABEL);
        setIsLocal(computeIsLocal(coords, radiusMiles, ""));
        setJustUpdated(true);
        setLocating(false);
      },
      () => {
        if (id !== requestId.current) return;
        setNearMeError("Couldn't get your location. Type a town or ZIP instead.");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = locationInput.trim();
    if (!trimmed) return;
    const corrected = correctCityTypo(trimmed);
    setLocationInput(corrected);
    setSubmitted(corrected);
    setJustUpdated(true);
    runSearch(corrected, radiusMiles);
  }

  function handleReset() {
    requestId.current++;
    updateCalendarUrl({ loc: null, lat: null, lng: null, r: null });
    setLoading(false);
    setLocating(false);
    setLocationInput(DEFAULT_LOCATION);
    setSubmitted(DEFAULT_LOCATION);
    setRadiusMiles(50);
    setGeo(COVINGTON_KY);
    setIsLocal(true);
    setNearMeError(null);
    setJustUpdated(true);
  }

  // Skip the first run: if a saved offline copy was served for a shared
  // link, its defaults must not wipe the filters out of the address bar.
  const radiusSynced = useRef(false);
  useEffect(() => {
    if (!radiusSynced.current) {
      radiusSynced.current = true;
      return;
    }
    updateCalendarUrl({ r: radiusMiles === 50 ? null : String(radiusMiles) });
  }, [radiusMiles]);

  async function shareSearch() {
    const result = await shareLink("CONington Gaming Calendar", window.location.href);
    setShareNote(result === "copied" ? "Link copied" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShareNote(null), 2500);
  }

  function closeShared() {
    setSharedId(null);
    updateCalendarUrl({ listing: null });
  }

  // For the "not covered yet" screen: the closest area we do cover, if
  // it's within a reasonable drive.
  const nearestArea = useMemo(() => {
    if (isLocal || !geo) return null;
    let best: { city: string; miles: number } | null = null;
    for (const area of COVERED_AREAS) {
      // Only offer an area that actually shows listings at this radius,
      // so "Show X" never lands on this same screen again.
      if (!listingsNear(localListings, area, radiusMiles)) continue;
      const miles = haversineMiles(geo.lat, geo.lng, area.lat, area.lng);
      if (!best || miles < best.miles) best = { city: area.city, miles };
    }
    return best && best.miles <= NEAREST_AREA_MAX_MILES
      ? { city: best.city, miles: Math.round(best.miles) }
      : null;
  }, [isLocal, geo, localListings, radiusMiles]);

  const sharedListing = sharedId ? localListings.find((l) => l.id === sharedId) : undefined;
  const sharedRef = useRef<HTMLDivElement>(null);
  // Someone opened a link to one listing: bring it into view.
  useEffect(() => {
    sharedRef.current?.scrollIntoView({ block: "start" });
  }, []);

  useEffect(() => {
    if (!justUpdated) return;
    const t = setTimeout(() => setJustUpdated(false), 1500);
    return () => clearTimeout(t);
  }, [justUpdated]);

  // Reacts instantly when the radius dropdown changes -- filtered
  // client-side, no API call needed.
  const filteredLocalListings = useMemo(() => {
    if (!geo) return localListings;
    return localListings.filter((l) => {
      if (l.lat == null || l.lng == null) return true;
      return haversineMiles(geo.lat, geo.lng, l.lat, l.lng) <= radiusMiles;
    });
  }, [localListings, geo, radiusMiles]);

  // Conventions get their own quick-list up top, pulled from the FULL
  // listings set regardless of the searched location/radius -- these are
  // all conventions CONington wants to promote across its whole coverage
  // area, not just ones close to whatever city was searched.
  const localConventions = useMemo(() => {
    return localListings
      .filter((l) => l.category === "convention")
      .filter((l) => datedEventIsCurrent(l.endDate ?? l.date, asOfDay))
      .sort((a, b) => {
        if (a.coningtonHosted !== b.coningtonHosted) return a.coningtonHosted ? -1 : 1;
        if (a.date && b.date) return new Date(a.date).getTime() - new Date(b.date).getTime();
        if (a.date) return -1;
        if (b.date) return 1;
        return 0;
      });
  }, [localListings, asOfDay]);

  // Conventions are fully handled by the quick-list above -- feeding them
  // into GamingDirectory too meant the exact same convention could show up
  // twice on the page (once in that list, again in its calendar/overflow
  // sections), which read as a confusing duplicate rather than two
  // different views of the same thing.
  const storeAndCommunityListings = useMemo(
    () => filteredLocalListings.filter((l) => l.category !== "convention"),
    [filteredLocalListings],
  );

  // One-time promo banners drop off the morning after their last Eastern day,
  // same as dated calendar events. A single remaining banner fills the phone
  // row and is capped and centered from the tablet breakpoint up.
  const promoBanners = [
    {
      end: "2027-10-10",
      href: "/the-conington-post#signup",
      src: "/community-events/conington-2027-banner.png",
      alt: "CONington 2027 -- Indie Tabletop Gaming Convention, October 8-10, 2027, Covington, KY -- where all are welcome at our tables.",
      width: 1560,
      height: 878,
      coverKickstarter: true,
    },
    {
      end: "2026-11-08",
      href: "https://gameconjunction.com/",
      src: "/community-events/game-con-junction-banner.png",
      alt: "Game Con Junction 2026 -- Louisville Marriott East, November 6-8 -- get your badge today at gameconjunction.com",
      width: 1080,
      height: 1080,
      coverKickstarter: false,
    },
  ].filter((banner) => datedEventIsCurrent(banner.end, asOfDay));

  return (
    <DistanceOriginContext.Provider value={geo}>
    <div>
      {/* Same card treatment as GamingDirectory's filter panel below --
          previously this form just floated on the dark page background
          while the filters sat in a bordered paper card, which read as two
          disconnected search tools instead of one "where, then what." */}
      <div className="cut-corners border-4 border-ink bg-paper p-4 sm:p-6">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label
              htmlFor="location-search"
              className="mb-1 block font-mono text-[11px] tracking-[0.15em] text-ink/50 uppercase"
            >
              Location
            </label>
            <input
              id="location-search"
              type="text"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="Enter a city, state, or ZIP code..."
              className="cut-corners w-full border-2 border-ink bg-paper px-4 py-3 font-sans text-ink placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-pink"
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="radius-select"
              className="mb-1 block font-mono text-[11px] tracking-[0.15em] text-ink/50 uppercase"
            >
              Within
            </label>
            <select
              id="radius-select"
              value={radiusMiles}
              onChange={(e) => setRadiusMiles(Number(e.target.value))}
              className="cut-corners font-display h-[46px] border-2 border-ink bg-paper px-3 text-sm tracking-widest text-ink uppercase focus:outline-none focus:ring-2 focus:ring-pink"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r} mi
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || locating}
            className="cut-corners font-display border-4 border-pink bg-pink px-6 py-3 text-sm tracking-widest text-paper uppercase shadow-[4px_4px_0_var(--ink)] transition-all hover:bg-ink hover:text-pink disabled:opacity-60"
          >
            {loading ? "Searching..." : justUpdated ? "Updated ✓" : "Search"}
          </button>

          <button
            type="button"
            onClick={handleNearMe}
            disabled={locating || loading}
            className="cut-corners font-display border-4 border-ink bg-paper px-4 py-3 text-sm tracking-widest text-ink uppercase transition-colors hover:border-pink hover:text-pink disabled:opacity-60"
          >
            {locating ? "Finding you..." : "Near me"}
          </button>

          {(submitted !== DEFAULT_LOCATION || radiusMiles !== 50) && (
            <button
              type="button"
              onClick={handleReset}
              className="cut-corners font-display border-2 border-ink/40 px-4 py-3 text-sm tracking-widest text-ink/60 uppercase transition-colors hover:border-ink hover:text-ink"
            >
              Reset
            </button>
          )}
          </div>
        </form>
        {nearMeError && (
          <p role="alert" className="mt-3 text-sm font-semibold text-pink">
            {nearMeError}
          </p>
        )}
      </div>

      <p
        className={`mt-3 text-sm font-semibold transition-colors duration-500 ${
          justUpdated && !loading ? "text-pink" : "text-paper/70"
        }`}
      >
        {loading
          ? `Searching near ${submitted}...`
          : isLocal
            ? `Showing the local calendar within ${radiusMiles} miles of ${submitted}.`
            : `No listings yet near ${submitted}.`}
      </p>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={shareSearch}
          className="font-mono text-xs tracking-widest text-paper/60 uppercase underline underline-offset-4 hover:text-pink"
        >
          Share this search
        </button>
        {shareNote && (
          <span role="status" className="font-mono text-xs text-paper/60 uppercase">
            {shareNote}
          </span>
        )}
      </div>

      {sharedListing && (
        <div ref={sharedRef} className="mt-6 scroll-mt-4 border-4 border-pink p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-display text-lg tracking-[0.1em] text-paper uppercase">
              Shared with you
            </p>
            <button
              type="button"
              onClick={closeShared}
              className="font-mono text-xs tracking-widest text-paper/60 uppercase underline underline-offset-4 hover:text-pink"
            >
              Close
            </button>
          </div>
          <ListingRow listing={sharedListing} isToday={false} />
        </div>
      )}

      {/* Phones put the map and calendar right under the search and the
          CONington banner after them. */}
      <div className="flex flex-col">
      {promoBanners.length > 0 && (
        <div
          className={`order-2 mt-6 grid grid-cols-1 gap-4 sm:order-1 ${promoBanners.length > 1 ? "sm:grid-cols-2" : ""}`}
        >
          {promoBanners.map((banner) => {
            const className = `promo-banner group relative block w-full ${
              promoBanners.length === 1
                ? "max-w-[1560px] justify-self-center md:max-w-[600px]"
                : ""
            }`;
            const art = (
              <>
                <span className="cut-corners relative block overflow-hidden border-4 border-ink shadow-[4px_4px_0_var(--pink)] transition-all group-hover:shadow-[6px_6px_0_var(--pink)]">
                  <Image
                    src={banner.src}
                    alt={banner.alt}
                    width={banner.width}
                    height={banner.height}
                    className="h-auto w-full"
                  />
                  {/* Hides the old Kickstarter line baked into the art. */}
                  {banner.coverKickstarter ? <span className="ks-cover" aria-hidden="true" /> : null}
                </span>
              </>
            );
            return banner.href.startsWith("/") ? (
              <Link key={banner.src} href={banner.href} className={className}>
                {art}
              </Link>
            ) : (
              <a
                key={banner.src}
                href={banner.href}
                target="_blank"
                rel="noopener noreferrer"
                className={className}
              >
                {art}
              </a>
            );
          })}
        </div>
      )}

      <div
        className={`order-1 mt-6 transition-shadow duration-500 sm:order-2 ${
          justUpdated ? "ring-4 ring-pink" : "ring-0 ring-transparent"
        }`}
      >
        {/* Kept mounted while hidden, so filters the visitor set survive a
            search for an area we don't cover yet. */}
        {/* Phones show the calendar and its buttons first and the conventions
            after it; wider screens keep conventions on top. */}
        <div hidden={!isLocal} className="flex flex-col">
            {localConventions.length > 0 && (
              <div id="calendar-conventions" className="order-2 mt-10 scroll-mt-16 sm:order-1 sm:mt-0 sm:mb-10 sm:scroll-mt-4">
                <h2 className="font-display mb-3 text-xl tracking-[0.15em] text-paper uppercase sm:mb-4 sm:text-2xl md:text-3xl">
                  Conventions
                </h2>
                {/* CONington's own con is a slim banner, not one more card. */}
                {localConventions
                  .filter((l) => l.coningtonHosted)
                  .map((listing) => (
                    <div
                      key={listing.id}
                      className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-2 border-pink bg-paper px-4 py-3"
                    >
                      <p className="min-w-0">
                        <span className="font-display block text-xl leading-tight tracking-wide text-ink uppercase">
                          {listing.name}
                        </span>
                        <span className="font-mono text-[11px] tracking-wide text-ink/70 uppercase">
                          {listing.schedule} &middot; {listing.city}
                        </span>
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={listing.link}
                          className="font-display shrink-0 border-2 border-pink bg-pink px-3 py-1.5 text-sm tracking-widest text-ink uppercase hover:border-ink hover:bg-ink hover:text-paper"
                        >
                          Be first to know
                        </a>
                        <ListingActions listing={listing} compact />
                      </div>
                    </div>
                  ))}
                {/* Phones: three slim rows until See all, so the cons never
                    crowd out the week's game nights. */}
                {!showAllConventions && (
                  <ul className="divide-y divide-paper/20 border-y border-paper/20 sm:hidden">
                    {localConventions
                      .filter((l) => !l.coningtonHosted)
                      .slice(0, PHONE_CONVENTION_LIMIT)
                      .map((listing) => (
                        <li key={listing.id}>
                          <a
                            href={listing.link}
                            {...(listing.link.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                            className="flex items-baseline justify-between gap-3 py-2.5"
                          >
                            <span className="font-display min-w-0 truncate text-base tracking-wide text-paper uppercase">
                              {listing.name}
                            </span>
                            <span className="max-w-[55%] shrink-0 truncate font-mono text-[11px] text-paper/60 uppercase">
                              {listing.date
                                ? `${new Date(Number(listing.date.slice(0, 4)), Number(listing.date.slice(5, 7)) - 1, Number(listing.date.slice(8, 10))).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · `
                                : ""}
                              {listing.city.split(",")[0]}
                            </span>
                          </a>
                        </li>
                      ))}
                  </ul>
                )}
                <div className={`${showAllConventions ? "grid" : "hidden sm:grid"} grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3`}>
                  {localConventions.filter((l) => !l.coningtonHosted).map((listing, i) => (
                    <div
                      key={listing.id}
                      className={
                        !showAllConventions && i >= PHONE_CONVENTION_LIMIT
                          ? "hidden sm:flex sm:flex-col [&>div]:flex-1"
                          : "flex flex-col [&>div]:flex-1"
                      }
                    >
                    <ConventionCard
                      listing={listing}
                      isToday={
                        listing.date
                          ? new Date(listing.date).toDateString() === now.toDateString()
                          : false
                      }
                    />
                    </div>
                  ))}
                </div>
                {localConventions.filter((l) => !l.coningtonHosted).length > PHONE_CONVENTION_LIMIT && (
                  <button
                    type="button"
                    onClick={() => setShowAllConventions((show) => !show)}
                    className="font-display mt-3 border-b-2 border-paper/60 text-sm tracking-widest text-paper uppercase hover:border-pink hover:text-pink sm:hidden"
                  >
                    {showAllConventions
                      ? "Show fewer conventions"
                      : `See all ${localConventions.filter((l) => !l.coningtonHosted).length} conventions`}
                  </button>
                )}
              </div>
            )}

            <div className="order-1 sm:order-2">
              <GamingDirectory
                listings={storeAndCommunityListings}
                initial={initial}
                allListings={localListings}
              />
            </div>

            <p className="order-3 mt-6 font-mono text-xs text-paper/40">
              {lastUpdatedText}
            </p>
        </div>
        {!isLocal && (
          <div className="cut-corners border-4 border-paper/30 bg-paper/5 p-8 text-center">
            <p className="font-display text-2xl tracking-wide text-paper uppercase">
              Data Not Available Yet
            </p>
            <p className="mt-3 text-paper/70">
              We haven&rsquo;t researched gaming listings for {submitted} yet.
              Right now we cover Covington, Cincinnati, Columbus,
              Indianapolis, Louisville, Dayton, Lexington, Nashville, Little
              Rock, and Pittsburgh.
            </p>
            {nearestArea && (
              <p className="mt-3 text-paper/70">
                The closest area we cover is{" "}
                <strong className="text-pink">{nearestArea.city}</strong>, about{" "}
                {nearestArea.miles} miles away.
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {nearestArea && (
                <button
                  type="button"
                  onClick={() => {
                    setLocationInput(nearestArea.city);
                    setSubmitted(nearestArea.city);
                    setJustUpdated(true);
                    runSearch(nearestArea.city, radiusMiles);
                  }}
                  className="cut-corners font-display border-4 border-pink bg-pink px-5 py-2 text-sm tracking-widest text-paper uppercase hover:bg-ink hover:text-pink"
                >
                  Show {nearestArea.city}
                </button>
              )}
              <a
                href="#add-listing"
                className="cut-corners font-display border-2 border-paper px-5 py-2 text-sm tracking-widest text-paper uppercase hover:bg-paper hover:text-ink"
              >
                Add a game night near you
              </a>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
    </DistanceOriginContext.Provider>
  );
}

"use client";

import { useState, useEffect, useMemo, useRef, type FormEvent } from "react";
import Image from "next/image";
import { GamingDirectory, ConventionCard, DistanceOriginContext, ListingRow } from "@/components/GamingDirectory";
import { CalendarPanel } from "@/components/CalendarPanel";
import { openCalendarPanel, useCalendarPanel } from "@/lib/calendar-panels";
import { SHOW_ALL_CONVENTIONS_EVENT, shareLink, updateCalendarUrl, type CalendarUrlState } from "@/lib/calendar-url";
import type { Listing } from "@/data/gaming-listings";
import { useSavedListings } from "@/lib/calendar-saved";
import { datedEventIsCurrent } from "@/lib/eastern-day";
import { COVINGTON_KY, haversineMiles } from "@/lib/geo";
import { COVERED_AREAS } from "@/lib/covered-areas";

const DEFAULT_LOCATION = "Covington, KY";
// The metro areas we research by hand, one tap each from the Metro areas
// button in the dragon menu. Covington and Cincinnati share one pick: they're across the river.
const METROS = COVERED_AREAS.filter((a) => a.slug !== "cincinnati")
  .map((a) => ({ ...a, label: a.slug === "covington" ? "Cincinnati / NKY" : a.city.replace(/, [A-Z]{2}$/, "") }))
  .sort((a, b) => (a.slug === "covington" ? -1 : b.slug === "covington" ? 1 : a.label.localeCompare(b.label)));
const RADIUS_OPTIONS = [10, 20, 30, 40, 50] as const;
const NEAR_ME_LABEL = "your location";
const NEAREST_AREA_MAX_MILES = 300;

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
  // The conventions panel opens on the full list; the swipe row is the short view.
  const [showAllConventions, setShowAllConventions] = useState(true);
  const [panel, setPanel] = useCalendarPanel(isLocal ? SEARCH_PANELS : UNCOVERED_PANELS);
  // The town box is on the main screen now; anything that asks for the
  // search (Change area, old links) closes panels and puts the cursor there.
  useEffect(() => {
    if (panel !== "search") return;
    openCalendarPanel(null);
    setTimeout(() => {
      const input = document.getElementById("location-search") as HTMLInputElement | null;
      input?.scrollIntoView({ behavior: "smooth", block: "center" });
      input?.focus({ preventScroll: true });
    }, 350);
  }, [panel]);
  useEffect(() => {
    const open = () => setShowAllConventions(true);
    window.addEventListener(SHOW_ALL_CONVENTIONS_EVENT, open);
    return () => window.removeEventListener(SHOW_ALL_CONVENTIONS_EVENT, open);
  }, []);
  // Each search, Near me, or Reset bumps this. A lookup that finishes after
  // a newer one started is ignored, so the label and results always match.
  const requestId = useRef(0);

  const now = new Date(nowIso);

  async function runSearch(loc: string, radius: number, scrollToResults = false) {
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
    const local = computeIsLocal(coords, radius, loc);
    setIsLocal(local);
    setLoading(false);
    if (scrollToResults) showResults(local, id);
  }

  // After a search from the panel, go to what it found. Waits for the
  // panel's history entry to close, or the browser puts the old scroll back.
  function showResults(local: boolean, id: number) {
    setTimeout(() => {
      if (id !== requestId.current) return;
      document
        .getElementById(local ? "calendar-results" : "calendar-uncovered")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 350);
  }

  function computeIsLocal(
    coords: { lat: number; lng: number } | null,
    radius: number,
    loc: string,
  ): boolean {
    return coords ? listingsNear(localListings, coords, radius) : isLocalByKeyword(loc);
  }

  // The major-city list under the town box: closes on a tap outside or Escape.
  const [cityListOpen, setCityListOpen] = useState(false);
  const cityBoxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!cityListOpen) return;
    const away = (e: PointerEvent) => {
      if (!cityBoxRef.current?.contains(e.target as Node)) setCityListOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCityListOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [cityListOpen]);

  // One tap on a metro area searches it straight away, with no lookup.
  function pickMetro(area: (typeof METROS)[number]) {
    const id = ++requestId.current;
    setNearMeError(null);
    setLocating(false);
    setLoading(false);
    const coords = { lat: area.lat, lng: area.lng };
    setGeo(coords);
    setLocationInput(area.city);
    setSubmitted(area.city);
    updateCalendarUrl(
      area.city === DEFAULT_LOCATION
        ? { loc: null, lat: null, lng: null }
        : { loc: area.city, lat: area.lat.toFixed(4), lng: area.lng.toFixed(4) },
    );
    const local = computeIsLocal(coords, radiusMiles, area.city);
    setIsLocal(local);
    setJustUpdated(true);
    setPanel(null);
    showResults(local, id);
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
        const local = computeIsLocal(coords, radiusMiles, "");
        setIsLocal(local);
        setJustUpdated(true);
        setLocating(false);
        setPanel(null);
        showResults(local, id);
      },
      (err) => {
        if (id !== requestId.current) return;
        setNearMeError(
          err.code === err.PERMISSION_DENIED
            ? "Location is turned off for this site, so Near me can't work. Type a town or ZIP above and tap Search."
            : "Couldn't get your location. Type a town or ZIP above and tap Search.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // "Cynthiana , KY" -> "Cynthiana, KY": stray spaces confuse the lookup.
    const trimmed = locationInput.trim().replace(/\s+,/g, ",").replace(/,(?=\S)/g, ", ").replace(/\s{2,}/g, " ");
    if (!trimmed) return;
    setCityListOpen(false);
    setNearMeError(null);
    const corrected = correctCityTypo(trimmed);
    setLocationInput(corrected);
    setSubmitted(corrected);
    setJustUpdated(true);
    runSearch(corrected, radiusMiles, true);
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


  return (
    <DistanceOriginContext.Provider value={geo}>
    <div>
      {/* Where to look sits right on the main screen, under the dragon. */}
      <section id="calendar-search" aria-label="Find games near you" className="mt-6 scroll-mt-4">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div ref={cityBoxRef} className="relative flex-1">
            <label
              htmlFor="location-search"
              className="mb-1 block font-mono text-[11px] tracking-[0.15em] text-paper/60 uppercase"
            >
              Find games near
            </label>
            <input
              id="location-search"
              type="text"
              value={locationInput}
              onChange={(e) => {
                setLocationInput(e.target.value);
                setNearMeError(null);
                setCityListOpen(false);
              }}
              placeholder="Enter a city, state, or ZIP code..."
              className="cut-corners w-full border-2 border-paper/60 bg-ink py-3 pr-14 pl-4 font-sans text-paper placeholder:text-paper/40 focus:outline-none focus:ring-2 focus:ring-pink"
            />
            {/* Type any town or ZIP, or open the arrow to pick a major city. */}
            <button
              type="button"
              onClick={() => setCityListOpen((o) => !o)}
              aria-expanded={cityListOpen}
              aria-controls="city-list"
              aria-label="Pick a major city"
              className="absolute right-1 bottom-1 flex h-11 w-11 items-center justify-center text-paper hover:text-pink"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d={cityListOpen ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
              </svg>
            </button>
            {cityListOpen && (
              <ul
                id="city-list"
                aria-label="Major cities"
                className="absolute top-full right-0 left-0 z-30 mt-1 max-h-80 overflow-y-auto border-2 border-paper/60 bg-ink shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
              >
                {METROS.map((area) => (
                  <li key={area.slug}>
                    <button
                      type="button"
                      onClick={() => {
                        setCityListOpen(false);
                        pickMetro(area);
                      }}
                      className={`font-display block min-h-12 w-full px-4 text-left text-base tracking-widest uppercase transition-colors hover:bg-paper hover:text-ink ${
                        submitted === area.city ? "text-pink" : "text-paper"
                      }`}
                    >
                      {area.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="radius-select"
              className="mb-1 block font-mono text-[11px] tracking-[0.15em] text-paper/60 uppercase"
            >
              Within
            </label>
            <select
              id="radius-select"
              value={radiusMiles}
              onChange={(e) => setRadiusMiles(Number(e.target.value))}
              className="cut-corners font-display h-12 border-2 border-paper/60 bg-ink px-3 text-sm tracking-widest text-paper uppercase focus:outline-none focus:ring-2 focus:ring-pink"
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
            className="cut-corners font-display border-2 border-pink bg-pink px-6 py-3 text-base tracking-widest text-ink uppercase transition-all hover:border-paper hover:bg-ink hover:text-paper disabled:opacity-60"
          >
            {loading ? "Searching..." : justUpdated ? "Updated ✓" : "Search"}
          </button>

          <button
            type="button"
            onClick={handleNearMe}
            disabled={locating || loading}
            className="cut-corners font-display border-2 border-paper/60 bg-ink px-4 py-3 text-sm tracking-widest text-paper uppercase transition-colors hover:border-pink hover:text-pink disabled:opacity-60"
          >
            {locating ? "Finding you..." : "Near me"}
          </button>

          {(submitted !== DEFAULT_LOCATION || radiusMiles !== 50) && (
            <button
              type="button"
              onClick={handleReset}
              className="cut-corners font-display border-2 border-paper/30 px-4 py-3 text-sm tracking-widest text-paper/70 uppercase transition-colors hover:border-paper hover:text-paper"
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
      </section>
      <CalendarPanel open={panel === "metros"} title="Metro areas" onClose={() => setPanel(null)}>
        <p className="mb-4 text-sm text-paper/70">
          Every listing in these areas is found and checked by hand. Tap one to see its games.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {METROS.map((area) => (
            <li key={area.slug}>
              <button
                type="button"
                onClick={() => pickMetro(area)}
                aria-pressed={submitted === area.city}
                className={`font-display min-h-12 w-full border-2 px-4 text-left text-lg tracking-widest uppercase transition-colors ${
                  submitted === area.city ? "border-paper bg-paper text-ink" : "border-paper/40 text-paper hover:border-paper"
                }`}
              >
                {area.label}
              </button>
            </li>
          ))}
        </ul>
      </CalendarPanel>

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p
          className={`min-w-0 flex-1 text-sm font-semibold transition-colors duration-500 ${
            justUpdated && !loading ? "text-pink" : "text-paper/70"
          }`}
        >
          {loading && (
            <Image
              src="/dragon-pin.png"
              alt=""
              width={96}
              height={96}
              className="mr-2 inline-block h-7 w-7 align-middle motion-safe:animate-bounce"
            />
          )}
          {loading
            ? `The dragon is searching near ${submitted}...`
            : isLocal
              ? `Within ${radiusMiles} miles of ${submitted}`
              : `No listings yet near ${submitted}.`}
        </p>
        <button
          type="button"
          onClick={shareSearch}
          className="font-mono text-xs tracking-widest text-paper/60 uppercase underline underline-offset-4 hover:text-pink"
        >
          Share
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
            <CalendarPanel open={panel === "conventions"} title="Conventions" onClose={() => setPanel(null)}>
              {(!isLocal || localConventions.length === 0) && (
                <p className="text-paper/70">
                  {isLocal
                    ? `No conventions within ${radiusMiles} miles of ${submitted} right now. Try a wider area.`
                    : `We haven\u2019t researched ${submitted} yet, so there are no conventions to show.`}
                </p>
              )}
              {isLocal && localConventions.length > 0 && (
              <div id="calendar-conventions">
                {/* One swipe row, CONington's own con first, so the cons never
                    push the week's game nights down the page. See all opens
                    the full cards. */}
                {!showAllConventions ? (
                  <ul
                    aria-label="Conventions, swipe for more"
                    className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0"
                  >
                    {[...localConventions.filter((l) => l.coningtonHosted), ...localConventions.filter((l) => !l.coningtonHosted)].map(
                      (listing) => (
                        <ConventionSlide key={listing.id} listing={listing} />
                      ),
                    )}
                  </ul>
                ) : (
                  <>
                    {localConventions
                      .filter((l) => l.coningtonHosted)
                      .map((listing) => (
                        <div key={listing.id} className="mb-4 max-w-md">
                          <ListingRow listing={listing} />
                        </div>
                      ))}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {localConventions
                        .filter((l) => !l.coningtonHosted)
                        .map((listing) => (
                          <div key={listing.id} className="flex flex-col [&>div]:flex-1">
                            <ConventionCard
                              listing={listing}
                              isToday={listing.date ? new Date(listing.date).toDateString() === now.toDateString() : false}
                            />
                          </div>
                        ))}
                    </div>
                  </>
                )}
                {localConventions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowAllConventions((show) => !show)}
                    className="font-display mt-2 min-h-12 border-b-2 border-paper/60 text-base tracking-widest text-paper uppercase hover:border-paper"
                  >
                    {showAllConventions ? "Show fewer conventions" : `See all ${localConventions.length} conventions`}
                  </button>
                )}
              </div>
              )}
            </CalendarPanel>

            <div className="order-1 sm:order-2">
              <GamingDirectory
                listings={storeAndCommunityListings}
                initial={initial}
                allListings={localListings}
                covered={isLocal}
                afterMap={
                  isLocal && localConventions.length > 0 ? (
                    <section aria-label="Conventions" className="mt-8">
                      <h2 className="font-display mb-3 text-xl tracking-[0.15em] text-paper uppercase sm:text-2xl">
                        Conventions
                      </h2>
                      {/* One swipe row, CONington's own con first; See all opens the full list. */}
                      <ul
                        aria-label="Conventions, swipe for more"
                        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0"
                      >
                        {[...localConventions.filter((l) => l.coningtonHosted), ...localConventions.filter((l) => !l.coningtonHosted)].map(
                          (listing) => (
                            <ConventionSlide key={listing.id} listing={listing} />
                          ),
                        )}
                      </ul>
                      {localConventions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowAllConventions(true);
                            setPanel("conventions");
                          }}
                          aria-haspopup="dialog"
                          className="font-display mt-2 min-h-12 border-b-2 border-paper/60 text-base tracking-widest text-paper uppercase hover:border-paper"
                        >
                          See all {localConventions.length} conventions
                        </button>
                      )}
                    </section>
                  ) : null
                }
              />
            </div>

            <p className="order-3 mt-6 font-mono text-xs text-paper/40">
              {lastUpdatedText}
            </p>
        </div>
        <CalendarPanel
          open={!isLocal && (panel === "map" || panel === "month" || panel === "filters")}
          title="Not covered yet"
          onClose={() => setPanel(null)}
        >
          <p className="text-paper/70">
            We haven&rsquo;t researched gaming listings for {submitted} yet
            {nearestArea ? `. The closest area we cover is ${nearestArea.city}, about ${nearestArea.miles} miles away.` : "."}
          </p>
          <button
            type="button"
            onClick={() => openCalendarPanel("search")}
            className="font-display mt-4 min-h-12 border-2 border-paper px-4 text-base tracking-widest text-paper uppercase hover:bg-paper hover:text-ink"
          >
            Change area
          </button>
        </CalendarPanel>
        {!isLocal && (
          <div id="calendar-uncovered" className="cut-corners scroll-mt-4 border-4 border-paper/30 bg-paper/5 p-8 text-center">
            <Image src="/dragon-guide.png" alt="" width={320} height={320} className="mx-auto mb-3 h-auto w-24" />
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
                    runSearch(nearestArea.city, radiusMiles, true);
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

/** "Jan 15" from a YYYY-MM-DD start date, read as a calendar day. */
const SEARCH_PANELS = ["search", "conventions", "metros"] as const;
// Outside the areas we cover, Map, Month and Filters say so instead of
// showing the last area's games.
const UNCOVERED_PANELS = ["search", "conventions", "map", "month", "filters", "metros"] as const;

function shortDate(iso: string | undefined): string | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function SlideSave({ listing, dark }: { listing: Listing; dark: boolean }) {
  const { isSaved, toggle } = useSavedListings();
  const saved = isSaved(listing.id);
  const tone = saved
    ? dark
      ? "border-paper bg-paper text-ink"
      : "border-ink bg-ink text-paper"
    : dark
      ? "border-paper/50 text-paper hover:border-paper"
      : "border-ink text-ink hover:border-pink hover:text-pink";
  return (
    <button
      type="button"
      onClick={() => toggle(listing.id)}
      aria-pressed={saved}
      aria-label={`${saved ? "Saved" : "Save"} ${listing.name}`}
      className={`font-display inline-flex min-h-12 items-center justify-center border-2 px-3.5 text-base tracking-widest uppercase ${tone}`}
    >
      {saved ? "Saved" : "Save"}
    </button>
  );
}

function ConventionSlide({ listing }: { listing: Listing }) {
  const external = !listing.link.startsWith("/");
  const linkProps = external ? { target: "_blank" as const, rel: "noopener noreferrer" } : {};
  // The 2027 banner art says October 8-10, 2027, so only that listing uses it.
  if (listing.coningtonHosted && listing.id === "conington-2027") {
    return (
      <li className="flex w-[82%] max-w-80 shrink-0 snap-start flex-col gap-2">
        {/* CONington's own banner art, the same image the page used before. */}
        <a
          href={listing.link}
          {...linkProps}
          className="promo-banner relative block overflow-hidden border-2 border-[#39ff14] shadow-[0_0_12px_#39ff14]"
        >
          <Image
            src="/community-events/conington-2027-banner.png"
            alt={`${listing.name}: Indie Tabletop Gaming Convention, ${listing.schedule.split(" -- ")[0]}, ${listing.city}. Where all are welcome at our tables.`}
            width={1560}
            height={878}
            sizes="320px"
            className="h-auto w-full"
          />
          {/* Hides the old Kickstarter line baked into the art. */}
          <span className="ks-cover" aria-hidden="true" />
        </a>
        <div className="flex flex-wrap gap-2">
          <a
            href={listing.link}
            {...linkProps}
            className="font-display inline-flex min-h-12 items-center justify-center border-2 border-pink bg-pink px-4 pt-0.5 text-base tracking-widest text-ink uppercase hover:border-paper hover:bg-paper"
          >
            Be first to know
          </a>
          <SlideSave listing={listing} dark />
        </div>
      </li>
    );
  }
  if (listing.coningtonHosted) {
    return (
      <li className="flex w-[82%] max-w-80 shrink-0 snap-start flex-col border-2 border-gold bg-paper p-4 text-ink">
        <p className="font-display text-sm tracking-[0.2em] text-ink/70 uppercase">Our convention</p>
        <a href={listing.link} {...linkProps} className="font-display mt-1 text-3xl leading-none tracking-wide uppercase hover:underline">
          {listing.name}
        </a>
        <p className="mt-1 text-sm text-ink/70">
          {listing.schedule.split(" -- ")[0]} &middot; {listing.city}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <SlideSave listing={listing} dark={false} />
        </div>
      </li>
    );
  }
  const date = shortDate(listing.date);
  return (
    <li className="flex w-[64%] max-w-64 shrink-0 snap-start flex-col border-2 border-paper/25 p-4 text-paper hover:border-paper">
      <a href={listing.link} {...linkProps} className="flex flex-1 flex-col">
        <span className="font-display text-xl leading-none tracking-wide text-paper/70 uppercase">
          {date ?? "Date TBA"}
        </span>
        <span className="font-display mt-1 line-clamp-2 text-xl leading-tight tracking-wide uppercase">{listing.name}</span>
        <span className="mt-1 text-sm text-paper/70">{listing.city}</span>
      </a>
      <div className="mt-3">
        <SlideSave listing={listing} dark />
      </div>
    </li>
  );
}

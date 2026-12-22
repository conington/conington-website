"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useFollowedHosts, useSavedListings } from "@/lib/calendar-saved";
import { hostOf, hostPageHref } from "@/lib/listing-host";
import { CALENDAR_QUICK_EVENT, updateCalendarUrl, type CalendarQuickKind, type CalendarUrlState } from "@/lib/calendar-url";
import { haversineMiles } from "@/lib/geo";
import { datedEventIsCurrent } from "@/lib/eastern-day";
import { isBeginnerFriendly, isKidFriendly, listingTimes } from "@/lib/listing-tags";
import { CalendarPanel } from "@/components/CalendarPanel";
import { openCalendarPanel, setMyWeekCount, useCalendarPanel } from "@/lib/calendar-panels";
import { CalendarQuiz, markQuizDone, quizDone } from "@/components/CalendarQuiz";
import { CalendarSpotlights, type Spotlight, type SpotlightNight } from "@/components/CalendarSpotlights";
import { ListingActions } from "@/components/ListingActions";
import { DragonGuide, guideButtonClass, guideQuietButtonClass } from "@/components/DragonGuide";
import dynamic from "next/dynamic";
import Image from "next/image";
import { GAME_TYPE_LABELS } from "@/data/gaming-listings";
import type { Day, GameType, LarpType, Listing, ListingCategory } from "@/data/gaming-listings";

// The map sits at the top of the calendar and loads in the browser only.
// If the map's code can't load (offline, or an old page after a new
// release), say so instead of breaking the calendar.
const CalendarMap = dynamic(
  () =>
    import("@/components/CalendarMap")
      .then((m) => m.CalendarMap)
      .catch(() => function MapOffline() {
        return (
          <DragonGuide compact title="The map needs a connection">
            Try again once you have signal, or use Week or Month view.
          </DragonGuide>
        );
      }),
  {
    ssr: false,
    loading: () => <DragonGuide compact busy title="Unrolling the map..." />,
  },
);

// The point distances are measured from: the searched town or ZIP, or the
// visitor's own location after "Near me". Null hides the distance line.
export const DistanceOriginContext = createContext<{ lat: number; lng: number } | null>(null);
/** How many listings each store or group has, so cards can link to its page. */
const HostCountsContext = createContext<Map<string, number>>(new Map());

function useDistanceLabel(listing: Listing): string | null {
  const origin = useContext(DistanceOriginContext);
  if (!origin || listing.lat == null || listing.lng == null) return null;
  const miles = haversineMiles(origin.lat, origin.lng, listing.lat, listing.lng);
  return miles < 10 ? `${miles.toFixed(1)} mi away` : `${Math.round(miles)} mi away`;
}

type GamingDirectoryProps = {
  listings: Listing[];
  /** Filters read from the page URL, so a shared link opens the same view. */
  initial?: CalendarUrlState;
  /** Everything on the page, conventions included, for the Saved list --
   *  saved listings show regardless of distance or filters. */
  allListings?: Listing[];
  /** False while the search is on an area we don't cover yet. */
  covered?: boolean;
  /** Shown under the small map, above the calendar (the convention row). */
  afterMap?: ReactNode;
};

// No "Conventions" option here -- conventions get their own always-visible
// quick-list above this component (see GamingSearchExperience), so this
// component's own data feed excludes them entirely to avoid showing the
// same convention twice on the page.
const CATEGORY_FILTERS: { key: ListingCategory | "all"; label: string }[] = [
  { key: "all", label: "All Venue Types" },
  { key: "store", label: "Game Stores" },
  { key: "community", label: "Community" },
];

// Built from GAME_TYPE_LABELS (src/data/gaming-listings.ts) so this dropdown
// and the submission form's Type of Game dropdown always match -- adding a
// new GameType there updates both automatically.
const GAME_TYPE_FILTERS: { key: GameType | "all"; label: string }[] = [
  { key: "all", label: "All Game Types" },
  ...(Object.entries(GAME_TYPE_LABELS) as [GameType, string][]).map(
    ([key, label]) => ({ key, label }),
  ),
];

// Game types rare enough that "unclassified" listings shouldn't default to
// visible when filtering by them -- see matchesGameType below.
const STRICT_GAME_TYPES = new Set<GameType>(["larp", "miniatures", "cosplay"]);

const LARP_TYPE_FILTERS: { key: LarpType | "all"; label: string }[] = [
  { key: "all", label: "All LARP Types" },
  { key: "boffer", label: "Boffer / Combat" },
  { key: "theater", label: "Theater-Style" },
  { key: "other", label: "Other" },
];

// `undefined` gameTypes means "not yet classified" -- show it under any
// filter rather than wrongly hide it. An explicit empty array means
// "confirmed not a tabletop game," so it's excluded from every game type.
// LARP and Miniatures are exceptions to the "unclassified passes" rule:
// unlike TTRPG/board/card (where most listings genuinely are one of those,
// so under-tagging should default to visible), these are rare enough that
// the vast majority of unclassified listings really aren't -- so selecting
// either only shows listings explicitly tagged for it.
function matchesGameType(listing: Listing, gameType: GameType | "all"): boolean {
  if (gameType === "all") return true;
  if (STRICT_GAME_TYPES.has(gameType))
    return Boolean(listing.gameTypes?.includes(gameType));
  if (!listing.gameTypes) return true;
  return listing.gameTypes.includes(gameType);
}

// Only meaningful for LARP listings -- picking a specific LARP type
// narrows to just that kind of LARP; everything else (including non-LARP
// listings) is excluded, same pattern as matchesGameType.
function matchesLarpType(listing: Listing, larpType: LarpType | "all"): boolean {
  if (larpType === "all") return true;
  if (!listing.larpTypes) return false;
  return listing.larpTypes.includes(larpType);
}

const DAYS: Day[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function isRecurringOnDay(listing: Listing, day: Day): boolean {
  if (listing.monthlyOn) return listing.monthlyOn.day === day;
  return Boolean(listing.days?.includes(day));
}

export function GamingDirectory({ listings, initial = {}, allListings, covered = true, afterMap }: GamingDirectoryProps) {
  // Map, Month, Filters and My Week open as panels over the calendar. A
  // shared ?view=month or ?saved=1 link opens that panel.
  // An area we don't cover yet only keeps My Week (it's this device's own list).
  const [panel, setPanel] = useCalendarPanel(
    covered ? DIRECTORY_PANELS : MY_WEEK_ONLY,
    initial.savedOnly ? "myweek" : initial.view === "month" ? "month" : initial.view === "map" ? "map" : null,
  );
  const view = panel === "month" ? "month" : "week";
  // Old links and app shortcuts pointed at #calendar-map; that opens the map panel now.
  useEffect(() => {
    if (covered && window.location.hash === "#calendar-map") openCalendarPanel("map");
  }, [covered]);
  // First visit on this device: "Find me a game" opens once, unless the
  // visitor came from a shared link (filters, a listing or a panel).
  useEffect(() => {
    if (!covered || quizDone()) return;
    if (window.location.search || window.location.hash) return;
    // Wait for the dragon screen to go, so the quiz isn't hidden behind it.
    const splashShowing = () => {
      const splash = document.getElementById("calendar-splash");
      if (!splash) return false;
      const style = getComputedStyle(splash);
      return style.display !== "none" && style.visibility !== "hidden";
    };
    let waited = 0;
    const timer = setInterval(() => {
      waited += 200;
      if (splashShowing() && waited < 6000) return;
      clearInterval(timer);
      markQuizDone();
      openCalendarPanel("quiz");
    }, 200);
    return () => clearInterval(timer);
    // Only on the first render: a later search must not pop it open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [mapIds, setMapIds] = useState<string[] | null>(null);
  const [mapListOpen, setMapListOpen] = useState(false);
  const [category, setCategory] = useState<ListingCategory | "all">(initial.category ?? "all");
  const [gameType, setGameType] = useState<GameType | "all">(initial.gameType ?? "all");
  const [larpType, setLarpType] = useState<LarpType | "all">(initial.larpType ?? "all");
  const [dayFilter, setDayFilter] = useState<Day | "all">(initial.day ?? "all");
  const [tonightOnly, setTonightOnly] = useState(initial.tonight ?? false);
  const [beginnerOnly, setBeginnerOnly] = useState(initial.beginner ?? false);
  const [kidsOnly, setKidsOnly] = useState(initial.kids ?? false);
  const savedOnly = panel === "myweek";
  const mode = tonightOnly ? "tonight" : "calendar";
  const { ids: savedIds } = useSavedListings();
  const { keys: followedKeys } = useFollowedHosts();

  // Keep the filters in the address bar so "Share this search" and the
  // browser's own share button send the same view.
  // Skip the first run: a saved offline copy served for a shared link
  // starts from defaults, and must not wipe the link's filters.
  const filtersSynced = useRef(false);
  useEffect(() => {
    if (!filtersSynced.current) {
      filtersSynced.current = true;
      return;
    }
    updateCalendarUrl({
      type: category === "all" ? null : category,
      game: gameType === "all" ? null : gameType,
      larp: larpType === "all" ? null : larpType,
      day: dayFilter === "all" ? null : dayFilter.toLowerCase(),
      view: view === "week" ? null : view,
      saved: savedOnly ? "1" : null,
      // Today is a quick look, never kept in the address bar: a reload or a
      // restored tab opens the whole week. ?today=1 links still open it.
      today: null,
      tonight: null,
      new: beginnerOnly ? "1" : null,
      kids: kidsOnly ? "1" : null,
    });
  }, [category, gameType, larpType, dayFilter, view, savedOnly, tonightOnly, beginnerOnly, kidsOnly]);
  // A ?today=1 link opens Today once; the address bar drops it so the next
  // visit or reload starts on the whole week.
  useEffect(() => {
    if (initial.tonight) updateCalendarUrl({ today: null, tonight: null });
  }, [initial.tonight]);
  // The quick links at the top of the page switch the view in place, so the
  // visitor's location and other filters stay as they are.
  useEffect(() => {
    const onQuick = (event: Event) => {
      const kind = (event as CustomEvent<CalendarQuickKind>).detail;
      if (kind === "tonight") setTonightOnly(true);
      else if (kind === "new") setBeginnerOnly(true);
      else if (kind === "map") openCalendarPanel("map");
      else return;
      event.preventDefault();
    };
    window.addEventListener(CALENDAR_QUICK_EVENT, onQuick);
    return () => window.removeEventListener(CALENDAR_QUICK_EVENT, onQuick);
  }, []);
  const activeFilterCount = [
    category !== "all",
    gameType !== "all",
    larpType !== "all",
    dayFilter !== "all",
    beginnerOnly,
    kidsOnly,
  ].filter(Boolean).length;

  const today = DAYS[new Date().getDay()];

  const filtered = useMemo(() => {
    return listings.filter((listing) => {
      if (category !== "all" && listing.category !== category) return false;
      if (!matchesGameType(listing, gameType)) return false;
      if (!matchesLarpType(listing, larpType)) return false;
      if (dayFilter !== "all" && !isRecurringOnDay(listing, dayFilter))
        return false;
      if (beginnerOnly && !isBeginnerFriendly(listing)) return false;
      if (kidsOnly && !isKidFriendly(listing)) return false;
      return true;
    });
  }, [listings, category, gameType, larpType, dayFilter, beginnerOnly, kidsOnly]);

  // "Tonight" uses the visitor's own clock, so it waits for the browser,
  // and it moves on by itself while the page stays open.
  const clockTick = useSyncExternalStore(subscribeClock, getClockTick, () => 0);
  const inBrowser = clockTick > 0;
  const { tonightListings, tonightNights, comingUp } = useMemo(() => {
    const nights = new Map<string, string>();
    if (!inBrowser) return { tonightListings: [] as Listing[], tonightNights: nights, comingUp: [] as { listing: Listing; day: Date }[] };
    const now = new Date(clockTick * 60000);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const rows: { listing: Listing; start: number }[] = [];
    for (const l of filtered) {
      const times = listingTimes(l);
      const crossesMidnight = times?.end != null && times.end <= times.start;
      if (occursOnDate(l, now)) {
        let stillOn: boolean;
        if (!times) stillOn = true;
        else if (times.end != null) stillOn = (crossesMidnight ? times.end + 24 * 60 : times.end) > nowMinutes;
        // No end time: count it as on for two hours after the start.
        else stillOn = times.start >= nowMinutes - 120;
        if (stillOn) {
          rows.push({ listing: l, start: times?.start ?? 24 * 60 });
          nights.set(l.id, dayString(now));
        }
      } else if (crossesMidnight && times && times.end! > nowMinutes && occursOnDate(l, yesterday)) {
        // Last night's game that runs past midnight.
        rows.push({ listing: l, start: times.start - 24 * 60 });
        nights.set(l.id, dayString(yesterday));
      }
    }
    // When nothing is left today, show the next nights instead of an empty screen.
    const next: { listing: Listing; day: Date }[] = [];
    for (let ahead = 1; ahead <= 7 && next.length < 6; ahead++) {
      const day = new Date(now);
      day.setDate(now.getDate() + ahead);
      const onDay = filtered
        .filter((l) => l.category !== "convention" && occursOnDate(l, day))
        .sort((a, b) => (listingTimes(a)?.start ?? 24 * 60) - (listingTimes(b)?.start ?? 24 * 60) || byConingtonThenName(a, b));
      for (const listing of onDay) {
        if (next.length >= 6) break;
        next.push({ listing, day });
      }
    }
    return {
      tonightListings: rows
        .sort((a, b) => a.start - b.start || byConingtonThenName(a.listing, b.listing))
        .map(({ listing }) => listing),
      tonightNights: nights,
      comingUp: next,
    };
  }, [filtered, inBrowser, clockTick]);

  // Stores and groups with no fixed day ("see store calendar") never land
  // on the Week or Month grid, which made thin areas look empty. List them
  // on their own, closest first.
  const origin = useContext(DistanceOriginContext);
  const unscheduled = useMemo(() => {
    const miles = (l: Listing) =>
      origin && l.lat != null && l.lng != null
        ? haversineMiles(origin.lat, origin.lng, l.lat, l.lng)
        : Number.POSITIVE_INFINITY;
    return filtered
      .filter((l) => !l.date && !l.days?.length && !l.monthlyOn)
      .sort((a, b) => {
        const aSpot = isSpotlighted(a);
        const bSpot = isSpotlighted(b);
        if (aSpot !== bSpot) return aSpot ? -1 : 1;
        return miles(a) - miles(b) || a.name.localeCompare(b.name);
      });
  }, [filtered, origin]);

  // The main screen's sideways row: today's games, or the week's in order.
  // Built in the browser only: "today" must be the visitor's day, not the
  // server's. Search engines read the city guide pages, which list it all.
  const rowItems = useMemo(() => {
    if (!inBrowser) return [] as { listing: Listing; day: string; label: string }[];
    const now = new Date(clockTick * 60000);
    const label = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    if (mode === "tonight") {
      if (tonightListings.length > 0)
        return tonightListings.map((l) => ({ listing: l, day: tonightNights.get(l.id) ?? dayString(now), label: "Today" }));
      return comingUp.map(({ listing, day }) => ({ listing, day: dayString(day), label: label(day) }));
    }
    const items: { listing: Listing; day: string; label: string }[] = tonightListings.map((l) => ({
      listing: l,
      day: tonightNights.get(l.id) ?? dayString(now),
      label: "Today",
    }));
    for (let ahead = 1; ahead <= 6 && items.length < 24; ahead++) {
      const day = new Date(now);
      day.setDate(now.getDate() + ahead);
      const onDay = filtered
        .filter((l) => l.category !== "convention" && occursOnDate(l, day))
        .sort((a, b) => (listingTimes(a)?.start ?? 24 * 60) - (listingTimes(b)?.start ?? 24 * 60) || byConingtonThenName(a, b));
      for (const listing of onDay) items.push({ listing, day: dayString(day), label: label(day) });
    }
    // Stores with no set day still belong on the main screen, after the dated nights.
    const dated = items.slice(0, 24);
    for (const listing of unscheduled.slice(0, 6)) dated.push({ listing, day: dayString(now), label: "Check their calendar" });
    return dated;
  }, [inBrowser, clockTick, mode, tonightListings, tonightNights, comingUp, filtered, unscheduled]);

  // Saved listings plus every night run by a store or group the visitor follows.
  const savedListings = useMemo(
    () =>
      (allListings ?? listings)
        .filter(
          (l) =>
            savedIds.includes(l.id) ||
            (l.category !== "convention" && followedKeys.includes(hostOf(l).key)),
        )
        .sort(byConingtonThenName),
    [allListings, listings, savedIds, followedKeys],
  );
  useEffect(() => setMyWeekCount(savedListings.length), [savedListings.length]);

  // My Week: saved nights over the next seven days, in time order, then
  // everything else saved (cons, nights further out, no fixed day).
  const myWeek = useMemo(() => {
    if (!inBrowser) return { days: [] as { day: Date; items: Listing[] }[], rest: savedListings };
    const now = new Date(clockTick * 60000);
    const days: { day: Date; items: Listing[] }[] = [];
    const inWeek = new Set<string>();
    for (let ahead = 0; ahead < 7; ahead++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
      const items = savedListings
        .filter((l) => l.category !== "convention" && occursOnDate(l, day))
        .sort((a, b) => (listingTimes(a)?.start ?? 24 * 60) - (listingTimes(b)?.start ?? 24 * 60) || byConingtonThenName(a, b));
      items.forEach((l) => inWeek.add(l.id));
      if (items.length) days.push({ day, items });
    }
    return { days, rest: savedListings.filter((l) => !inWeek.has(l.id)) };
  }, [savedListings, inBrowser, clockTick]);
  const followedLabels = useMemo(() => {
    const labels = new Map<string, string>();
    for (const l of allListings ?? listings) {
      if (l.category === "convention") continue;
      const host = hostOf(l);
      if (followedKeys.includes(host.key) && !labels.has(host.key)) labels.set(host.key, host.label);
    }
    return Array.from(labels.values()).sort((a, b) => a.localeCompare(b));
  }, [allListings, listings, followedKeys]);

  // Whether a listing actually lands somewhere on the calendar grid AS
  // CURRENTLY SHOWN (this specific week, or this specific month) --
  // distinct from just "having a recurring pattern." A weekly `days` item
  // always does (any 7-day week contains every weekday). A `monthlyOn` item
  // always does in Month view (its one occurrence always falls somewhere in
  // whatever month is displayed), but in Week view it usually does NOT --
  // "1st Saturday of the month" is only visible on the ~1-in-4 weeks that
  // actually contain it. A one-time `date` only counts if it falls within
  // the displayed week/month.
  function occursInCurrentView(l: Listing, view: "week" | "month", now: Date): boolean {
    if (l.days) return true;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    // End boundaries need to cover the WHOLE last day, not just its
    // midnight -- otherwise a same-day event with a real time-of-day (e.g.
    // "Sat 10:00 AM") falls just after a midnight cutoff and looks like
    // it's outside the window it's actually in.
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const weekStartDate = startOfWeek(now);
    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setDate(weekStartDate.getDate() + 6);
    weekEndDate.setHours(23, 59, 59, 999);
    if (l.monthlyOn) {
      if (view === "month") return true;
      const occurrence = getNthWeekdayOfMonth(
        now.getFullYear(),
        now.getMonth(),
        l.monthlyOn.day,
        l.monthlyOn.nth,
      );
      return occurrence != null && occurrence >= weekStartDate && occurrence <= weekEndDate;
    }
    if (l.date) {
      const d = new Date(l.date);
      const rangeStart = view === "month" ? monthStart : weekStartDate;
      const rangeEnd = view === "month" ? monthEnd : weekEndDate;
      return d >= rangeStart && d <= rangeEnd;
    }
    return false;
  }

  // The map shows what the calendar below shows. If that is nothing (a
  // tight filter, nothing saved yet), it shows every listing in the area
  // instead, so it is never an empty map.
  const shownListings = mode === "tonight" ? tonightListings : filtered;
  const mapFallback = !shownListings.some((l) => l.lat != null && l.lng != null);
  const mapListings = useMemo(
    // Conventions have their own list on the page, so the fallback leaves them out.
    () => (mapFallback ? listings : shownListings),
    [mapFallback, listings, shownListings],
  );
  const inMapView = useMemo(() => {
    if (!mapIds) return [];
    const ids = new Set(mapIds);
    const miles = (l: Listing) =>
      origin && l.lat != null && l.lng != null ? haversineMiles(origin.lat, origin.lng, l.lat, l.lng) : 0;
    return mapListings.filter((l) => ids.has(l.id)).sort((a, b) => miles(a) - miles(b) || a.name.localeCompare(b.name));
  }, [mapIds, mapListings, origin]);

  // Some filters (LARP, Miniatures/Wargaming, Cosplay especially) can match
  // a set of listings where NONE of them land anywhere on the default
  // Week/Month view -- every venue just says "see store calendar," or the
  // only match is a convention months away. When that happens, showing the
  // Week/Month grid first means every visible day reads "Nothing
  // scheduled" -- which looks exactly like the filter is broken. Skip the
  // empty calendar in that case and show a plain message instead.
  const hasScheduledItems = useMemo(() => {
    const now = new Date();
    return filtered.some((l) => occursInCurrentView(l, view, now));
  }, [filtered, view]);

  // Spotlights: themed picks for the next 7 days (big events: 60 days),
  // from everything in the area, whatever filters are on below.
  const spotlights = useMemo<Spotlight[]>(() => {
    if (!inBrowser) return [];
    const now = new Date(clockTick * 60000);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nightsWithin = (list: Listing[], days: number): SpotlightNight[] => {
      const out: SpotlightNight[] = [];
      for (const listing of list) {
        for (let i = 0; i < days; i++) {
          const date = new Date(start);
          date.setDate(start.getDate() + i);
          if (occursOnDate(listing, date) || withinDates(listing, date)) {
            out.push({ listing, date });
            break;
          }
        }
      }
      return out.sort((a, b) => a.date.getTime() - b.date.getTime() || byConingtonThenName(a.listing, b.listing));
    };
    // Each tile opens a clean view (only its own filter on), so the list
    // matches the tile's count.
    const open = (apply: () => void) => () => {
      setTonightOnly(false);
      setPanel(null);
      setCategory("all");
      setGameType("all");
      setLarpType("all");
      setDayFilter("all");
      setBeginnerOnly(false);
      setKidsOnly(false);
      apply();
      document.getElementById("calendar-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    // Same set as the Conventions list on the page (finished ones dropped).
    const todayKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
    const conventions = (allListings ?? []).filter(
      (l) => l.category === "convention" && datedEventIsCurrent(l.endDate ?? l.date, todayKey),
    );
    return [
      {
        key: "new",
        title: "New players welcome",
        blurb: "Hosts who teach, run demos or welcome first-timers.",
        nights: nightsWithin(listings.filter(isBeginnerFriendly), 7),
        action: "See them all",
        onOpen: open(() => setBeginnerOnly(true)),
      },
      {
        key: "kids",
        title: "Kids and families",
        blurb: "Nights the host says are for kids, teens or families.",
        nights: nightsWithin(listings.filter(isKidFriendly), 7),
        action: "See them all",
        onOpen: open(() => setKidsOnly(true)),
      },
      {
        key: "larp",
        title: "LARP",
        blurb: "Live action roleplay: boffer, theater and more.",
        nights: nightsWithin(listings.filter((l) => matchesGameType(l, "larp")), 7),
        action: "See LARP",
        onOpen: open(() => setGameType("larp")),
      },
      {
        key: "big",
        title: "Conventions and big events",
        blurb: "Multi-day cons worth planning a weekend around.",
        nights: nightsWithin(conventions, 60),
        action: "See conventions",
        onOpen: () => openCalendarPanel("conventions"),
      },
    ];
  }, [inBrowser, clockTick, listings, allListings, setPanel]);

  const hostCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of allListings ?? listings) {
      if (l.category === "convention") continue;
      const key = hostOf(l).key;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [allListings, listings]);

  const activeTab: PhoneTab =
    panel === "map" ? "map" : panel === "myweek" ? "saved" : mode === "tonight" ? "tonight" : "week";
  function goTo(tab: PhoneTab) {
    if (tab === "map") return setPanel("map");
    if (tab === "saved") return setPanel("myweek");
    setPanel(null);
    setTonightOnly(tab === "tonight");
    document.getElementById("calendar-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function clearFilters() {
    setCategory("all");
    setGameType("all");
    setLarpType("all");
    setDayFilter("all");
    setBeginnerOnly(false);
    setKidsOnly(false);
  }

  const filtersTitle = activeFilterCount > 0 ? `Filters (${activeFilterCount} on)` : "Filters";
  return (
    <HostCountsContext.Provider value={hostCounts}>
    <div>
      <PhoneTabBar active={activeTab} savedCount={savedListings.length} onSelect={goTo} />

      <CalendarQuiz
        open={panel === "quiz"}
        onClose={() => setPanel(null)}
        onDone={(answers) => {
          setCategory("all");
          setGameType(answers.game);
          setLarpType("all");
          setDayFilter("all");
          setTonightOnly(answers.when === "today");
          setBeginnerOnly(answers.who === "new");
          setKidsOnly(answers.who === "kids");
          setPanel(null);
          // After the panel's history entry is gone, or the browser would
          // put the old scroll position back.
          setTimeout(() => {
            document.getElementById("calendar-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 300);
        }}
      />

      <CalendarPanel wide open={panel === "map"} title="Map" onClose={() => setPanel(null)}>
        <section id="calendar-map" aria-label="Map">
        <CalendarMap
          listings={mapListings}
          origin={origin}
          onVisibleChange={setMapIds}
          className="h-[50vh] min-h-[260px] max-h-[520px]"
        />
        {mapFallback && mapListings.length > 0 && (
          <p className="mt-2 font-mono text-xs text-paper/60">
            Nothing on the map matches that, so it shows everything near you.
          </p>
        )}
        {inMapView.length > 0 && (
          <div className="mt-4">
            <h2 className="font-display text-xl tracking-[0.1em] text-paper uppercase">
              On this map ({inMapView.length})
            </h2>
            <ul className="mt-2 divide-y divide-paper/15 border-y border-paper/15">
              {/* Phones list two, so today's games are close to the top. */}
              {(mapListOpen ? inMapView : inMapView.slice(0, MAP_LIST_LIMIT)).map((l, i) => (
                <MapListItem key={l.id} listing={l} className={!mapListOpen && i >= 2 ? "hidden sm:block" : undefined} />
              ))}
            </ul>
            {inMapView.length > 2 && (
              <button
                type="button"
                onClick={() => setMapListOpen((open) => !open)}
                className={`font-display mt-3 min-h-12 border-2 border-paper/50 px-4 text-sm tracking-widest text-paper uppercase hover:bg-paper hover:text-ink ${inMapView.length <= MAP_LIST_LIMIT ? "sm:hidden" : ""}`}
              >
                {mapListOpen ? "Show fewer" : `List all ${inMapView.length}`}
              </button>
            )}
          </div>
        )}
        </section>
      </CalendarPanel>

      <CalendarPanel
        open={panel === "filters"}
        title={filtersTitle}
        onClose={() => setPanel(null)}
        footer={
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setPanel(null)}
              className="font-display min-h-12 flex-1 border-2 border-pink bg-pink px-4 text-lg tracking-widest text-ink uppercase hover:border-paper hover:bg-paper"
            >
              Show {mode === "tonight" ? tonightListings.length : filtered.length} games
            </button>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="font-display min-h-12 border-2 border-paper/60 px-4 text-lg tracking-widest text-paper uppercase hover:bg-paper hover:text-ink"
              >
                Clear
              </button>
            )}
          </div>
        }
      >
        <div id="calendar-filters" className="flex flex-col gap-5">
        <div
          className={`grid grid-cols-1 gap-3 ${gameType === "larp" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
        >
          <div>
            <label
              htmlFor="venue-type-filter"
              className="mb-1 block font-mono text-[11px] tracking-[0.15em] text-paper/60 uppercase"
            >
              Venue Type
            </label>
            <select
              id="venue-type-filter"
              value={category}
              onChange={(e) => setCategory(e.target.value as ListingCategory | "all")}
              className="cut-corners font-display w-full border-2 border-paper/60 bg-ink min-h-12 px-3 text-sm tracking-widest text-paper uppercase focus:outline-none focus:ring-2 focus:ring-pink"
            >
              {CATEGORY_FILTERS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="game-type-filter"
              className="mb-1 block font-mono text-[11px] tracking-[0.15em] text-paper/60 uppercase"
            >
              Game Type
            </label>
            <select
              id="game-type-filter"
              value={gameType}
              onChange={(e) => {
                const next = e.target.value as GameType | "all";
                setGameType(next);
                if (next !== "larp") setLarpType("all");
              }}
              className="cut-corners font-display w-full border-2 border-paper/60 bg-ink min-h-12 px-3 text-sm tracking-widest text-paper uppercase focus:outline-none focus:ring-2 focus:ring-pink"
            >
              {GAME_TYPE_FILTERS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {gameType === "larp" && (
            <div>
              <label
                htmlFor="larp-type-filter"
                className="mb-1 block font-mono text-[11px] tracking-[0.15em] text-paper/60 uppercase"
              >
                LARP Type
              </label>
              <select
                id="larp-type-filter"
                value={larpType}
                onChange={(e) => setLarpType(e.target.value as LarpType | "all")}
                className="cut-corners font-display w-full border-2 border-paper/60 bg-ink min-h-12 px-3 text-sm tracking-widest text-paper uppercase focus:outline-none focus:ring-2 focus:ring-pink"
              >
                {LARP_TYPE_FILTERS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs tracking-widest text-paper/60 uppercase">
              Day:
            </span>
            <button
              type="button"
              onClick={() => setDayFilter("all")}
              className={`border min-h-11 min-w-11 px-2.5 font-mono text-xs tracking-wide uppercase transition-colors ${
                dayFilter === "all"
                  ? "border-paper bg-paper text-ink"
                  : "border-paper/30 text-paper/80 hover:border-paper"
              }`}
            >
              Any
            </button>
            {DAYS.map((d) => {
              const isToday = d === today;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDayFilter(d)}
                  title={isToday ? "Today" : undefined}
                  className={`relative border min-h-11 min-w-11 px-2.5 font-mono text-xs tracking-wide uppercase transition-colors ${
                    dayFilter === d
                      ? isToday
                        ? "border-paper bg-paper text-ink"
                        : "border-paper bg-paper text-ink"
                      : isToday
                        ? "border-paper text-paper hover:bg-paper/10"
                        : "border-paper/30 text-paper/80 hover:border-paper"
                  }`}
                >
                  {d.slice(0, 3)}
                  {isToday && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-0.5 right-0.5 h-1 w-1 rounded-full ${
                        dayFilter === d ? "bg-ink" : "bg-paper"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setBeginnerOnly((on) => !on)}
            aria-pressed={beginnerOnly}
            className={`font-display border-2 min-h-12 px-3.5 text-sm tracking-widest uppercase transition-colors ${
              beginnerOnly ? "border-paper bg-paper text-ink" : "border-paper/60 text-paper hover:bg-paper/10"
            }`}
          >
            New players welcome
          </button>
          <button
            type="button"
            onClick={() => setKidsOnly((on) => !on)}
            aria-pressed={kidsOnly}
            className={`font-display border-2 min-h-12 px-3.5 text-sm tracking-widest uppercase transition-colors ${
              kidsOnly ? "border-paper bg-paper text-ink" : "border-paper/60 text-paper hover:bg-paper/10"
            }`}
          >
            Kids and families
          </button>
          </div>
        </div>
      </CalendarPanel>

      <CalendarPanel wide open={panel === "month"} title="Month" onClose={() => setPanel(null)}>
        <MonthCalendar listings={filtered} />
      </CalendarPanel>

      <CalendarPanel open={panel === "myweek"} title={`My Week (${savedListings.length})`} onClose={() => setPanel(null)}>
        {savedListings.length === 0 && (
          <DragonGuide title="Your week is empty">
            Tap Save on a listing, or Follow on a store or group to keep all of
            its nights, and it will show up here on this device.
          </DragonGuide>
        )}

        {savedListings.length > 0 && (
          <div>
            <p className="mb-5 text-sm text-paper/70">
              {followedLabels.length > 0 ? "Saved and followed" : "Your saved listings"}, on this device only.
              {followedLabels.length > 0 &&
                ` Following ${followedLabels.join(", ")}. Their nights show here as they are added.`}
            </p>
            {myWeek.days.map(({ day, items }) => (
              <div key={dayString(day)} className="mb-6">
                <h3 className="font-display mb-2 border-b border-paper/25 pb-1 text-2xl tracking-wide text-paper uppercase">
                  {isSameLocalDay(day, new Date(clockTick * 60000))
                    ? "Today"
                    : day.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                </h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {items.map((item) => (
                    <ListingRow key={item.id} listing={item} on={dayString(day)} />
                  ))}
                </div>
              </div>
            ))}
            {myWeek.rest.length > 0 && (
              <div>
                {myWeek.days.length > 0 && (
                  <h3 className="font-display mb-2 border-b border-paper/25 pb-1 text-2xl tracking-wide text-paper/80 uppercase">
                    Also saved
                  </h3>
                )}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {myWeek.rest.map((item) => (
                    <ListingRow key={item.id} listing={item} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

      </CalendarPanel>

      {/* The main screen: today's or this week's games in one sideways row,
          then the conventions. Everything else opens as a panel. */}
      <section id="calendar-results" aria-label="Games near you" className="mt-8 scroll-mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl tracking-[0.1em] text-paper uppercase sm:text-3xl">
            {mode === "tonight" ? "Today" : "This week"}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex border-2 border-paper/60">
              <button
                type="button"
                onClick={() => setTonightOnly(true)}
                aria-pressed={tonightOnly}
                className={`font-display min-h-11 px-3.5 text-sm tracking-widest uppercase transition-colors ${
                  tonightOnly ? "bg-paper text-ink" : "text-paper hover:bg-paper/10"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setTonightOnly(false)}
                aria-pressed={!tonightOnly}
                className={`font-display min-h-11 px-3.5 text-sm tracking-widest uppercase transition-colors ${
                  !tonightOnly ? "bg-paper text-ink" : "text-paper hover:bg-paper/10"
                }`}
              >
                Week
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPanel("filters")}
              aria-haspopup="dialog"
              className="font-display min-h-12 border-2 border-paper/60 px-3.5 text-sm tracking-widest text-paper uppercase transition-colors hover:bg-paper/10"
            >
              {filtersTitle}
            </button>
          </div>
        </div>
        <GameRow
          items={rowItems}
          ready={inBrowser}
          empty={
            <DragonGuide
              title={mode === "tonight" ? "No games today. Start one?" : "Nothing matches"}
              action={
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => openCalendarPanel("add")} aria-haspopup="dialog" className={guideButtonClass}>
                    Add your game night
                  </button>
                  {activeFilterCount > 0 && (
                    <button type="button" onClick={clearFilters} className={guideQuietButtonClass}>
                      Clear filters
                    </button>
                  )}
                </div>
              }
            >
              Try clearing a filter, picking a different day or a wider area.
            </DragonGuide>
          }
        />
        <button
          type="button"
          onClick={() => setPanel("list")}
          aria-haspopup="dialog"
          className="font-display mt-2 min-h-12 border-b-2 border-paper/60 text-base tracking-widest text-paper uppercase hover:border-paper"
        >
          {mode === "tonight" ? "See all of today" : "See the whole week"}
        </button>
      </section>
      {afterMap}

      {/* The full list opens over the main screen. */}
      <CalendarPanel
        wide
        open={panel === "list"}
        title={mode === "tonight" ? "Today" : "This week"}
        onClose={() => setPanel(null)}
      >
      <div id="calendar-list">
        {mode === "tonight" && inBrowser && (
          <div>
            <h2 className="font-display mb-4 border-b-4 border-paper pb-2 text-4xl leading-none tracking-wide text-paper uppercase">
              Today
            </h2>
            {tonightListings.length === 0 ? (
              <div>
                <DragonGuide
                  title="No games today. Start one?"
                  action={
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => openCalendarPanel("add")} aria-haspopup="dialog" className={guideButtonClass}>
                        Add your game night
                      </button>
                      {activeFilterCount > 0 && (
                        <button type="button" onClick={clearFilters} className={guideQuietButtonClass}>
                          Clear filters
                        </button>
                      )}
                    </div>
                  }
                >
                  {comingUp.length > 0
                    ? "Nothing else on today that matches. Here\u2019s what\u2019s coming up next."
                    : "Nothing on today or this week that matches. Try a wider radius or clear a filter."}
                </DragonGuide>
                {comingUp.length > 0 && (
                  <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {comingUp.map(({ listing, day }) => (
                      <div key={`${listing.id}-${dayString(day)}`} className="flex flex-col">
                        <p className="mb-1.5 font-mono text-[11px] tracking-[0.2em] text-paper/60 uppercase">
                          {day.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                        </p>
                        <ListingRow listing={listing} isToday={false} on={dayString(day)} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {tonightListings.map((item) => (
                  <ListingRow key={item.id} listing={item} isToday={false} on={tonightNights.get(item.id)} />
                ))}
              </div>
            )}
          </div>
        )}

        {mode === "calendar" && filtered.length === 0 && (
          <DragonGuide
            title="Nothing matches"
            action={
              activeFilterCount > 0 ? (
                <button type="button" onClick={clearFilters} className={guideQuietButtonClass}>
                  Clear filters
                </button>
              ) : undefined
            }
          >
            Try clearing a filter, picking a different day or a wider area.
          </DragonGuide>
        )}

        {mode === "calendar" && filtered.length > 0 && !hasScheduledItems && (
          <p className="text-paper/70">
            Nothing here has a set day this week.
            {" Try Month, a different day, or check back later."}
            {unscheduled.length > 0 &&
              " Some stores and groups post their own schedules, so check their calendars below."}
          </p>
        )}

        {mode === "calendar" &&
          hasScheduledItems &&
          <WeekCalendar listings={filtered} foldPastDays={dayFilter === "all"} />}

        {mode === "calendar" && unscheduled.length > 0 && (
          <OngoingList listings={unscheduled} />
        )}
      </div>
      </CalendarPanel>

      <div className="mt-12">
        <CalendarSpotlights spotlights={spotlights} now={new Date(clockTick * 60000)} />
      </div>
    </div>
    </HostCountsContext.Provider>
  );
}

/** One sideways row of game cards. It drifts slowly on its own, pauses
 *  while a mouse is over it, and stops for good once someone touches,
 *  scrolls or tabs into it. It never moves for reduced-motion settings. */
function GameRow({
  items,
  ready,
  empty,
}: {
  items: { listing: Listing; day: string; label: string }[];
  ready: boolean;
  empty: ReactNode;
}) {
  const rowRef = useRef<HTMLUListElement>(null);
  // Once someone touches the row it never moves on its own again, even
  // when the list refreshes.
  const stoppedRef = useRef(false);
  useEffect(() => {
    const row = rowRef.current;
    if (!row || items.length < 2) return;
    if (stoppedRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stopped = false;
    let hovering = false;
    let frame = 0;
    let last = 0;
    let pos = row.scrollLeft;
    let waitUntil = 0;
    const step = (t: number) => {
      if (stopped) return;
      const dt = last ? t - last : 0;
      last = t;
      if (!hovering && t > waitUntil && row.scrollWidth > row.clientWidth) {
        pos += dt * 0.03; // about 30px a second
        if (pos >= row.scrollWidth - row.clientWidth - 1) {
          pos = 0;
          waitUntil = t + 2500;
        }
        row.scrollLeft = pos;
      }
      frame = requestAnimationFrame(step);
    };
    const halt = () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
    const stop = () => {
      stoppedRef.current = true;
      halt();
    };
    const enter = () => {
      hovering = true;
    };
    const leave = () => {
      hovering = false;
      pos = row.scrollLeft;
    };
    row.addEventListener("pointerdown", stop);
    row.addEventListener("touchstart", stop, { passive: true });
    row.addEventListener("wheel", stop, { passive: true });
    row.addEventListener("focusin", stop);
    row.addEventListener("mouseenter", enter);
    row.addEventListener("mouseleave", leave);
    waitUntil = performance.now() + 1500;
    frame = requestAnimationFrame(step);
    return () => {
      halt();
      row.removeEventListener("pointerdown", stop);
      row.removeEventListener("touchstart", stop);
      row.removeEventListener("wheel", stop);
      row.removeEventListener("focusin", stop);
      row.removeEventListener("mouseenter", enter);
      row.removeEventListener("mouseleave", leave);
    };
  }, [items]);

  if (!ready) return <div className="mt-4 h-40" aria-hidden="true" />;
  if (items.length === 0) return <div className="mt-4">{empty}</div>;
  return (
    <ul
      ref={rowRef}
      aria-label="Games, swipe for more"
      className="-mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0"
    >
      {items.map(({ listing, day, label }) => (
        <li key={`${listing.id}-${day}`} className="flex w-[82%] max-w-sm shrink-0 flex-col [&>div:last-child]:flex-1">
          <p className="mb-1.5 font-mono text-[11px] tracking-[0.2em] text-paper/60 uppercase">{label}</p>
          <ListingRow listing={listing} isToday={false} on={day} />
        </li>
      ))}
    </ul>
  );
}

const DIRECTORY_PANELS = ["filters", "map", "month", "myweek", "quiz", "list"] as const;
const MY_WEEK_ONLY = ["myweek"] as const;

const ONGOING_PHONE_LIMIT = 5;

function OngoingList({ listings }: { listings: Listing[] }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <section className="mt-12" aria-labelledby="ongoing-heading">
      <div className="mb-4 border-b-2 border-paper/30 pb-2">
        <h2
          id="ongoing-heading"
          className="font-display text-xl tracking-[0.1em] text-paper uppercase sm:text-2xl"
        >
          Check their calendar
        </h2>
        <p className="mt-1 text-sm text-paper/60">
          Stores and groups nearby that post their own schedules. Tap one to
          see what&rsquo;s on.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {listings.map((item, i) => (
          <div
            key={item.id}
            className={
              !showAll && i >= ONGOING_PHONE_LIMIT
                ? "hidden md:flex md:flex-col [&>div]:flex-1"
                : "flex flex-col [&>div]:flex-1"
            }
          >
            <ListingRow listing={item} isToday={false} />
          </div>
        ))}
      </div>
      {listings.length > ONGOING_PHONE_LIMIT && (
        <button
          type="button"
          onClick={() => setShowAll((show) => !show)}
          className="cut-corners font-display mt-4 w-full border-2 border-paper px-4 py-2 text-sm tracking-widest text-paper uppercase hover:bg-paper hover:text-ink md:hidden"
        >
          {showAll ? "Show fewer" : `Show all ${listings.length}`}
        </button>
      )}
    </section>
  );
}

function getNthWeekdayOfMonth(
  year: number,
  month: number,
  day: Day,
  nth: number,
): Date | null {
  const targetDow = DAYS.indexOf(day);
  const first = new Date(year, month, 1);
  const offset = (targetDow - first.getDay() + 7) % 7;
  const date = 1 + offset + (nth - 1) * 7;
  const result = new Date(year, month, date);
  return result.getMonth() === month ? result : null;
}

/** A multi-day dated event (a con) that is running on this day. */
function withinDates(listing: Listing, date: Date): boolean {
  if (!listing.date || !listing.endDate) return false;
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Bare "YYYY-MM-DD" means that local day (new Date() would read UTC midnight).
  const parse = (v: string) => {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(v);
  };
  const s = parse(listing.date);
  const e = parse(listing.endDate);
  return (
    day >= new Date(s.getFullYear(), s.getMonth(), s.getDate()).getTime() &&
    day <= new Date(e.getFullYear(), e.getMonth(), e.getDate()).getTime()
  );
}

function occursOnDate(listing: Listing, date: Date): boolean {
  if (listing.date) return isSameLocalDay(new Date(listing.date), date);
  if (listing.startsOn && dayString(date) < listing.startsOn) return false;
  if (listing.monthlyOn) {
    const occurrence = getNthWeekdayOfMonth(
      date.getFullYear(),
      date.getMonth(),
      listing.monthlyOn.day,
      listing.monthlyOn.nth,
    );
    return occurrence ? isSameLocalDay(occurrence, date) : false;
  }
  if (listing.days) return listing.days.includes(DAYS[date.getDay()]);
  return false;
}

// Shared check for the pink-star treatment -- CONington's own events, plus
// anything explicitly spotlighted (cross-promoted partner content that
// isn't CONington-hosted but gets the same visual prominence).
function isSpotlighted(listing: Listing): boolean {
  return Boolean(listing.coningtonHosted || listing.spotlight);
}

// CONington-hosted/spotlighted events always sort first within a day; two
// same-priority items with an actual start time (e.g. two one-time dated
// events landing on the same day) sort earliest-first -- alphabetical was
// putting a 6pm event ahead of a 3pm event purely because its title sorts
// first alphabetically, regardless of which one actually starts first.
// Name is still the final tiebreaker for anything without a comparable time.
function byConingtonThenName(a: Listing, b: Listing) {
  const aSpot = isSpotlighted(a);
  const bSpot = isSpotlighted(b);
  if (aSpot !== bSpot) return aSpot ? -1 : 1;
  if (a.date && b.date) {
    const aTime = new Date(a.date).getTime();
    const bTime = new Date(b.date).getTime();
    if (aTime !== bTime) return aTime - bTime;
  }
  return a.name.localeCompare(b.name);
}

function startOfWeek(date: Date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay());
  return d;
}

const noopSubscribe = () => () => {};

// A clock that ticks every minute (and when the tab comes back into view),
// for views that depend on the time of day.
function subscribeClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 60 * 1000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}
function getClockTick() {
  return Math.floor(Date.now() / 60000);
}

function WeekCalendar({
  listings,
  foldPastDays,
}: {
  listings: Listing[];
  /** Off while a day filter is on, so a past day picked on purpose still shows. */
  foldPastDays: boolean;
}) {
  // Which days count as "already gone" depends on the visitor's own clock,
  // not the server's (UTC on Vercel), so folding waits until the page has
  // loaded in the browser.
  const inBrowser = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const now = new Date();
  const currentWeekStart = startOfWeek(now);

  // Weeks always run the full Sunday - Saturday, whether it's the current
  // week or one reached via Prev/Next -- a "week" that only shows today
  // onward (this used to hide already-passed days in the current week)
  // isn't a week at all on, say, a Saturday, when it would show just one
  // day. Today is still marked/highlighted below; it's just no longer the
  // reason earlier days vanish.
  const [weekStart, setWeekStart] = useState(() => currentWeekStart);
  // On phones, days already gone this week are folded behind a button so
  // the screen opens on today. The week itself still runs Sun-Sat, and
  // tablet and desktop still show every day.
  const [showPastDays, setShowPastDays] = useState(false);
  const isCurrentWeek = isSameLocalDay(weekStart, currentWeekStart);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + i);
      return {
        date,
        // In time order, so the next game up is always first.
        items: listings
          .filter((l) => occursOnDate(l, date))
          .sort((a, b) => (listingTimes(a)?.start ?? 24 * 60) - (listingTimes(b)?.start ?? 24 * 60) || byConingtonThenName(a, b)),
      };
    });
  }, [listings, weekStart]);

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const canFold = inBrowser && foldPastDays && isCurrentWeek;
  const pastDayCount = canFold ? days.filter(({ date }) => date < todayStart).length : 0;

  const rangeDays = `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  // The year drops on the narrowest phones so the heading stays on one line.
  const rangeLabel = (
    <>
      {rangeDays}
      <span className="hidden min-[400px]:inline">, {weekEnd.getFullYear()}</span>
    </>
  );

  return (
    <div>
      <div className="mb-4 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        <button
          type="button"
          onClick={() => setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 7))}
          className="cut-corners whitespace-nowrap border-2 border-paper px-3 py-1 font-display text-sm uppercase tracking-widest text-paper hover:bg-paper hover:text-ink"
        >
          &larr; Prev
        </button>
        <h2 className="font-display text-center text-lg leading-tight tracking-[0.06em] text-paper uppercase sm:text-2xl sm:tracking-[0.1em]">
          {rangeLabel}
        </h2>
        <button
          type="button"
          onClick={() => setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7))}
          className="cut-corners whitespace-nowrap border-2 border-paper px-3 py-1 font-display text-sm uppercase tracking-widest text-paper hover:bg-paper hover:text-ink"
        >
          Next &rarr;
        </button>
      </div>

      {canFold && pastDayCount > 0 && (
        <button
          type="button"
          onClick={() => setShowPastDays((show) => !show)}
          className="mb-6 font-mono text-xs tracking-widest text-paper/60 uppercase underline underline-offset-4 hover:text-pink sm:hidden"
        >
          {showPastDays
            ? "Hide earlier days this week"
            : `Show earlier days this week (${pastDayCount})`}
        </button>
      )}

      <div className="flex flex-col gap-8">
        {days.map(({ date, items }) => {
          const isToday = isSameLocalDay(date, now);
          const folded = canFold && !showPastDays && date < todayStart;
          return (
            <div key={date.toISOString()} className={folded ? "hidden sm:block" : undefined}>
              {isToday ? (
                <div className="mb-3 flex items-baseline gap-3 border-b-4 border-paper pb-2">
                  <h3 className="font-display text-4xl leading-none tracking-wide text-paper uppercase">Today</h3>
                  <span className="font-display text-lg tracking-widest text-paper/70 uppercase">
                    {date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                  </span>
                </div>
              ) : (
                <div className="mb-3 flex items-baseline gap-3 border-b border-paper/25 pb-2">
                  <h3 className="font-display text-2xl tracking-wide text-paper/90 uppercase">
                    {date.toLocaleDateString("en-US", { weekday: "long" })}
                  </h3>
                  <span className="font-display text-base tracking-widest text-paper/60 uppercase">
                    {date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                </div>
              )}
              {items.length === 0 ? (
                <p className="text-sm text-paper/40">Nothing scheduled.</p>
              ) : (
                <DayItems items={items} isToday={isToday} on={dayString(date)} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Phones show the first few game nights of a day; the rest are one tap away.
const DAY_PHONE_LIMIT = 5;

function DayItems({ items, isToday, on }: { items: Listing[]; isToday: boolean; on: string }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {items.map((item, i) => (
          <div
            key={item.id}
            className={
              !showAll && i >= DAY_PHONE_LIMIT
                ? "hidden md:flex md:flex-col [&>div]:flex-1"
                : "flex flex-col [&>div]:flex-1"
            }
          >
            <ListingRow listing={item} isToday={isToday} on={on} />
          </div>
        ))}
      </div>
      {items.length > DAY_PHONE_LIMIT && (
        <button
          type="button"
          onClick={() => setShowAll((show) => !show)}
          className="font-display mt-3 min-h-12 w-full border-2 border-paper/50 px-4 text-base tracking-widest text-paper uppercase hover:bg-paper hover:text-ink md:hidden"
        >
          {showAll ? "Show fewer" : `Show ${items.length - DAY_PHONE_LIMIT} more`}
        </button>
      )}
    </>
  );
}

function MonthCalendar({ listings }: { listings: Listing[] }) {
  const now = new Date();
  const [monthCursor, setMonthCursor] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();

  const cells = useMemo(() => {
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + i);
      return {
        date,
        inMonth: date.getMonth() === month,
        // CONington-hosted first, then alphabetical (not source order --
        // otherwise live-scraped events, listed first, always fill the
        // visible slots and bury hand-added stores behind "+more").
        items: listings
          .filter((l) => occursOnDate(l, date))
          .sort(byConingtonThenName),
      };
    });
  }, [listings, year, month]);

  const selectedItems = selectedDate
    ? listings
        .filter((l) => occursOnDate(l, selectedDate))
        .sort((a, b) => (listingTimes(a)?.start ?? 24 * 60) - (listingTimes(b)?.start ?? 24 * 60) || byConingtonThenName(a, b))
    : [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setMonthCursor(new Date(year, month - 1, 1));
            setSelectedDate(null);
          }}
          className="cut-corners whitespace-nowrap border-2 border-paper px-3 py-1 font-display text-sm uppercase tracking-widest text-paper hover:bg-paper hover:text-ink"
        >
          &larr; Prev
        </button>
        <h2 className="font-display text-center text-xl leading-tight tracking-[0.08em] text-paper uppercase sm:text-2xl sm:tracking-[0.15em]">
          {monthCursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </h2>
        <button
          type="button"
          onClick={() => {
            setMonthCursor(new Date(year, month + 1, 1));
            setSelectedDate(null);
          }}
          className="cut-corners whitespace-nowrap border-2 border-paper px-3 py-1 font-display text-sm uppercase tracking-widest text-paper hover:bg-paper hover:text-ink"
        >
          Next &rarr;
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {DAYS.map((d) => (
          <div
            key={d}
            className="pb-1 text-center font-mono text-[10px] tracking-widest text-paper/60 uppercase"
          >
            {d.slice(0, 3)}
          </div>
        ))}
        {cells.map(({ date, inMonth, items }) => {
          const isToday = isSameLocalDay(date, now);
          const isSelected = selectedDate && isSameLocalDay(date, selectedDate);
          return (
            <button
              key={date.toISOString()}
              type="button"
              disabled={items.length === 0}
              onClick={() => setSelectedDate(date)}
              aria-label={`${date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}: ${items.length} ${items.length === 1 ? "game" : "games"}`}
              className={`flex min-h-16 w-full flex-col items-start gap-0.5 overflow-hidden border p-1.5 text-left transition-colors sm:min-h-36 sm:p-2 ${
                isSelected
                  ? "border-pink bg-pink/10"
                  : "border-paper/30"
              } ${inMonth ? "bg-paper" : "bg-paper/10"} ${
                items.length > 0 ? "cursor-pointer hover:border-pink" : "cursor-default"
              }`}
            >
              <span
                className={`font-mono text-xs ${
                  isToday
                    ? "bg-pink px-1 font-bold text-ink"
                    : inMonth
                      ? "text-ink/70"
                      : "text-paper/50"
                }`}
              >
                {date.getDate()}
              </span>
              {/* Phones: a count per day, tap for the list. Wider screens name the games. */}
              {items.length > 0 && (
                <span className="mt-auto bg-ink px-1.5 font-mono text-xs font-bold leading-snug text-paper sm:hidden">
                  {items.length}
                </span>
              )}
              {items.slice(0, 6).map((item) => (
                <span
                  key={item.id}
                  className={`hidden w-full truncate sm:block font-mono text-[9px] font-bold leading-tight sm:text-[10px] ${
                    isSpotlighted(item)
                      ? "text-pink"
                      : inMonth
                        ? "text-ink/70 font-normal"
                        : "text-paper/50 font-normal"
                  }`}
                >
                  {isSpotlighted(item) && "★ "}
                  {item.name}
                </span>
              ))}
              {items.length > 6 && (
                <span
                  className={`hidden sm:block font-mono text-[9px] font-bold sm:text-[10px] ${
                    inMonth ? "text-pink" : "text-pink/70"
                  }`}
                >
                  +{items.length - 6} more
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tapping a day opens it in its own panel over the month. */}
      <CalendarPanel
        open={selectedDate != null}
        layer={1}
        title={
          selectedDate
            ? selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
            : ""
        }
        onClose={() => setSelectedDate(null)}
      >
        {selectedDate && selectedItems.length === 0 && <p className="text-paper/60">Nothing on this day.</p>}
        {selectedDate && selectedItems.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {selectedItems.map((listing) => (
              <ListingRow
                key={listing.id}
                listing={listing}
                isToday={isSameLocalDay(selectedDate, now)}
                on={dayString(selectedDate)}
              />
            ))}
          </div>
        )}
      </CalendarPanel>
    </div>
  );
}

function isSameLocalDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const MAP_LIST_LIMIT = 5;

type PhoneTab = "tonight" | "map" | "week" | "saved";

// Phones get an app-style bar along the bottom of the screen.
function PhoneTabBar({
  active,
  savedCount,
  onSelect,
}: {
  active: PhoneTab;
  savedCount: number;
  onSelect: (tab: PhoneTab) => void;
}) {
  const tabs: { id: PhoneTab; label: string }[] = [
    { id: "tonight", label: "Today" },
    { id: "map", label: "Map" },
    { id: "week", label: "Week" },
    { id: "saved", label: savedCount ? `My Week (${savedCount})` : "My Week" },
  ];
  return (
    <nav
      aria-label="Calendar sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-paper/30 bg-ink pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      <ul className="grid grid-cols-4">
        {tabs.map((tab) => {
          const on = tab.id === active;
          return (
            <li key={tab.id}>
              <button
                type="button"
                onClick={() => onSelect(tab.id)}
                aria-current={on ? "true" : undefined}
                aria-label={`Show ${tab.id === "tonight" ? "today" : tab.id}`}
                className={`font-display block min-h-12 w-full whitespace-nowrap px-1 py-3 text-sm tracking-wider uppercase min-[400px]:text-base ${
                  on ? "bg-paper text-ink" : "text-paper/80"
                }`}
              >
                {tab.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MapListItem({ listing, className = "" }: { listing: Listing; className?: string }) {
  const distance = useDistanceLabel(listing);
  const external = !listing.link.startsWith("/");
  return (
    <li className={`py-2 ${className}`}>
      <a
        href={listing.link}
        {...(external ? { target: "_blank" as const, rel: "noopener noreferrer" } : {})}
        className="group block"
      >
        <span className="font-display text-lg tracking-wide text-paper uppercase group-hover:text-pink">
          {listing.name}
        </span>
        <span className="block text-sm text-paper/70">
          {listing.schedule}
          {distance ? ` · ${distance}` : ` · ${listing.city}`}
        </span>
      </a>
    </li>
  );
}

/** "All 3 from Capstone Games": a link to the host's page, when it has more than one listing. */
function MoreFromHost({ listing }: { listing: Listing }) {
  const counts = useContext(HostCountsContext);
  if (listing.category === "convention") return null;
  const host = hostOf(listing);
  const count = counts.get(host.key) ?? 0;
  if (count < 2) return null;
  return (
    <a
      href={hostPageHref(host.key)}
      className="inline-block self-start underline underline-offset-4 hover:text-pink"
    >
      All {count} from {host.label} &rarr;
    </a>
  );
}

/** A local calendar day as YYYY-MM-DD. */
function dayString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ListingRow({
  listing,
  on,
}: {
  listing: Listing;
  /** Kept for callers; the day heading above now says when it's today. */
  isToday?: boolean;
  /** The night this card stands for (YYYY-MM-DD), for the going count. */
  on?: string;
}) {
  // CONington's own nights are the one cream, gold-edged card; everything
  // else is a slim black card, so the page reads as a list, not a wall.
  const featured = Boolean(listing.coningtonHosted);
  const distance = useDistanceLabel(listing);
  const where = listing.venue ?? listing.city;
  const cost = displayCost(listing.cost);
  const runBy = runByLabel(listing);
  const time = timeLabel(listing);
  const sub = featured ? "text-ink/70" : "text-paper/70";
  return (
    <div
      className={`group relative flex flex-1 flex-col border-2 transition-colors ${
        featured
          ? "border-gold bg-paper text-ink"
          : listing.spotlight
            ? "border-paper/60 bg-ink text-paper hover:border-paper"
            : "border-paper/20 bg-ink text-paper hover:border-paper/50"
      }`}
    >
      <a
        href={listing.link}
        {...(listing.link.startsWith("/")
          ? {}
          : { target: "_blank" as const, rel: "noopener noreferrer" })}
        className="flex flex-1 gap-3 p-3 pb-2.5 sm:p-4 sm:pb-3"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={`font-display text-2xl leading-none tracking-wide ${featured ? "text-ink" : "text-paper"}`}>
            {time ?? <span className={`font-sans text-sm tracking-normal ${sub}`}>{listing.schedule.split(" -- ")[0]}</span>}
          </span>
          <h3 className="font-display mt-1 text-xl leading-tight tracking-wide uppercase group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
            {isSpotlighted(listing) && (
              <span className={`mr-1.5 ${featured ? "text-gold" : "text-paper"}`} aria-hidden="true">&#9733;</span>
            )}
            {listing.name}
          </h3>
          <span className={`mt-0.5 text-sm leading-snug ${sub}`}>
            {where}
            {distance ? <span className={featured ? "text-ink" : "text-paper"}>{` · ${distance}`}</span> : null}
          </span>
          {(cost || isBeginnerFriendly(listing)) && (
            <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {cost && <span className="font-semibold">{cost}</span>}
              {isBeginnerFriendly(listing) && <span className={sub}>New players welcome</span>}
            </span>
          )}
        </span>
        <span className="hidden sm:block">
          <CategoryArt listing={listing} />
        </span>
      </a>
      <div className="px-3 pb-3 sm:px-4 sm:pb-4">
        <ListingActions
          listing={listing}
          on={on}
          dark={!featured}
          details={
            <div className={`flex flex-col gap-1 border-t pt-2 text-sm ${featured ? "border-ink/20" : "border-paper/20"} ${sub}`}>
              <span>{listing.schedule}</span>
              {listing.venue && <span>{`${listing.venue}, ${listing.city}`}</span>}
              {runBy && <span>Run by {runBy}</span>}
              {listing.note && <span className="italic">{listing.note}</span>}
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <a
                  href={listing.link}
                  {...(listing.link.startsWith("/") ? {} : { target: "_blank" as const, rel: "noopener noreferrer" })}
                  className={`font-semibold underline underline-offset-4 ${featured ? "text-ink" : "text-paper"}`}
                >
                  Get details &rarr;
                </a>
                <CheckedLine listing={listing} />
              </span>
              <MoreFromHost listing={listing} />
            </div>
          }
        />
      </div>
    </div>
  );
}

/** "7 PM" or "6:30 PM", from the listing's start time, or null when unknown. */
function timeLabel(listing: Listing): string | null {
  const times = listingTimes(listing);
  if (!times || times.start <= 0) return null;
  const h = Math.floor(times.start / 60) % 24;
  const m = times.start % 60;
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

// A small drawn badge per kind of listing, in place of photos we don't have
// permission to use.
function CategoryArt({ listing }: { listing: Listing }) {
  if (listing.photo?.startsWith("/gaming-calendar-photos/")) {
    return (
      <Image
        src={listing.photo}
        alt=""
        width={44}
        height={44}
        className="h-9 w-9 shrink-0 border-2 border-ink object-cover shadow-[2px_2px_0_var(--pink)] sm:h-11 sm:w-11"
      />
    );
  }
  // One mark per kind of game, so a list can be scanned by what you play.
  // A night that lists several types gets the first one listed.
  const types = listing.gameTypes ?? [];
  const kind = types.includes("larp")
    ? "larp"
    : listing.category === "convention"
      ? "con"
      : types[0] === "ttrpg"
        ? "ttrpg"
        : types[0] === "card"
          ? "card"
          : types[0] === "miniatures"
            ? "minis"
            : types[0] === "board"
              ? "board"
              : listing.category === "store"
                ? "store"
                : "group";
  const label = {
    larp: "LARP",
    con: "Convention",
    ttrpg: "Roleplaying games",
    card: "Card games",
    minis: "Miniatures",
    board: "Board games",
    store: "Game store",
    group: "Community group",
  }[kind];
  return (
    <span
      role="img"
      aria-label={label}
      className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-ink bg-ink text-pink shadow-[2px_2px_0_var(--pink)] sm:h-11 sm:w-11"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        {kind === "store" && (
          <>
            <path d="M3 9l1.5-5h15L21 9" />
            <path d="M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3" />
            <path d="M5 12v8h14v-8" />
            <path d="M10 20v-5h4v5" />
          </>
        )}
        {kind === "group" && (
          <>
            <circle cx="8" cy="7" r="2.5" />
            <circle cx="16" cy="7" r="2.5" />
            <path d="M3.5 20c0-3.5 2-6 4.5-6s4.5 2.5 4.5 6" />
            <path d="M11.5 20c0-3.5 2-6 4.5-6s4.5 2.5 4.5 6" />
          </>
        )}
        {kind === "con" && (
          <>
            <rect x="5" y="5" width="14" height="16" rx="1" />
            <path d="M9 2v5M15 2v5" />
            <path d="M8 12h8M8 16h5" />
          </>
        )}
        {kind === "board" && (
          <>
            <rect x="4" y="4" width="16" height="16" rx="2.5" />
            <circle cx="9" cy="9" r="1.2" fill="currentColor" />
            <circle cx="15" cy="15" r="1.2" fill="currentColor" />
            <circle cx="15" cy="9" r="1.2" fill="currentColor" />
            <circle cx="9" cy="15" r="1.2" fill="currentColor" />
          </>
        )}
        {kind === "card" && (
          <>
            <rect x="3.5" y="6" width="11" height="15" rx="1.5" transform="rotate(-12 9 13.5)" />
            <rect x="9.5" y="3" width="11" height="15" rx="1.5" />
            <path d="M15 8l1.5 2.5L15 13l-1.5-2.5z" />
          </>
        )}
        {kind === "ttrpg" && (
          <>
            <path d="M12 2.5l8.5 5v9L12 21.5l-8.5-5v-9z" />
            <path d="M12 7l4.5 8h-9z" />
            <path d="M3.5 7.5L7.5 15M20.5 7.5L16.5 15M12 2.5V7M7.5 15L12 21.5l4.5-6.5" />
          </>
        )}
        {kind === "minis" && (
          <>
            <circle cx="12" cy="5.5" r="2.5" />
            <path d="M9 21l1-8h4l1 8" />
            <path d="M8.5 11h7" />
            <path d="M6 21h12" />
          </>
        )}
        {kind === "larp" && (
          <>
            <path d="M14.5 3H21v6.5L10 20.5 3.5 14z" />
            <path d="M6 17l-3 3" />
            <path d="M8.5 12.5l3 3" />
          </>
        )}
      </svg>
    </span>
  );
}

/** "See event page" says nothing the card's own "Get details" doesn't. */
function displayCost(cost: string): string {
  return cost.replace(/\.?\s*see (the )?event page\.?\s*$/i, "").trim();
}

/** Who runs the night, when that isn't already the listing's own name.
 *  CONington's own nights say so in their note. */
function runByLabel(listing: Listing): string | null {
  if (listing.coningtonHosted) return null;
  const label = hostOf(listing).label;
  if (!label) return null;
  // Skip it when the title or the note already says who runs it.
  if (listing.name.toLowerCase().includes(label.toLowerCase())) return null;
  if (/^run by\b/i.test(listing.note ?? "")) return null;
  return label;
}

function CheckedLine({ listing }: { listing: Listing }) {
  let text: string | null = null;
  if (listing.live) text = "Live from their calendar";
  else if (listing.checkedOn) {
    const [y, m] = listing.checkedOn.split("-").map(Number);
    const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    text = `Checked ${month}`;
  }
  if (!text) return null;
  return (
    <span className="inline-block self-start border border-current/40 px-1.5 py-0.5 font-mono text-[11px] tracking-wide uppercase opacity-80">
      {text}
    </span>
  );
}

const POST_LINK = "join The CONington Post";

function CostLine({ cost }: { cost: string }) {
  const at = cost.indexOf(POST_LINK);
  if (at === -1) return cost;
  return (
    <>
      {cost.slice(0, at)}
      <span className="inline border-b-[3px] border-pink pb-px">{POST_LINK}</span>
      {cost.slice(at + POST_LINK.length)}
    </>
  );
}

// Compact variant for a long, browse-at-a-glance list (the Conventions
// section, which can run a dozen-plus cards deep) -- same visual language
// as ListingRow, just tighter: smaller type, no venue/note line, more cards
// fit per row.
export function ConventionCard({
  listing,
  isToday,
}: {
  listing: Listing;
  isToday: boolean;
}) {
  const spotlighted = isSpotlighted(listing);
  const distance = useDistanceLabel(listing);
  return (
    // Actions sit in the card's flow (not pinned to its bottom), so a row of
    // buttons that wraps onto two lines never covers the text.
    <div
      className={`cut-corners group relative flex flex-col border-2 bg-paper shadow-[3px_3px_0_var(--pink)] transition-all hover:shadow-[5px_5px_0_var(--ink)] ${
        spotlighted ? "border-pink border-l-6" : "border-ink"
      }`}
    >
    <a
      href={listing.link}
      {...(listing.link.startsWith("/")
        ? {}
        : { target: "_blank" as const, rel: "noopener noreferrer" })}
      className={`relative flex flex-1 flex-col p-3 pb-2 ${isToday ? "pr-14" : ""}`}
    >
      {isToday && (
        <span className="stamp-tape cut-corners absolute top-1.5 right-1.5 border border-ink/20 bg-pink px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-paper uppercase">
          Today
        </span>
      )}
      <h3
        className={`font-display text-sm leading-tight tracking-tight uppercase ${
          spotlighted ? "text-pink" : "text-ink group-hover:text-pink"
        }`}
      >
        {spotlighted && (
          <span aria-hidden="true" className="mr-1">
            &#9733;
          </span>
        )}
        {listing.name}
      </h3>
      <p className="mt-0.5 truncate font-mono text-[10px] tracking-wide text-ink/60 uppercase">
        {listing.city}
      </p>
      {distance && (
        <p className="mt-0.5 font-mono text-[10px] font-bold tracking-wide text-ink">
          {distance}
        </p>
      )}
      <p className="mt-1.5 text-xs text-ink/80">{listing.schedule}</p>
      <p className="mt-1.5 font-mono text-[10px] font-bold tracking-wide text-ink">
        <CostLine cost={displayCost(listing.cost)} />
      </p>
    </a>
    <div className="px-3 pb-3">
      <ListingActions listing={listing} compact />
    </div>
    </div>
  );
}

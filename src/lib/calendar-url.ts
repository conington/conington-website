import type { Day, GameType, LarpType, ListingCategory } from "@/data/gaming-listings";
import { GAME_TYPE_LABELS } from "@/data/gaming-listings";

// The calendar's filters live in the page URL, so a link can be shared and
// opens on the same search. "Near me" is never written to the URL: a
// visitor's own location stays on their device.

export type CalendarUrlState = {
  location?: { label: string; lat: number; lng: number };
  radius?: number;
  category?: ListingCategory;
  gameType?: GameType;
  larpType?: LarpType;
  day?: Day;
  view?: "week" | "month" | "map";
  listing?: string;
  savedOnly?: boolean;
  tonight?: boolean;
  beginner?: boolean;
  kids?: boolean;
};

const DAYS: Day[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const CATEGORIES: ListingCategory[] = ["store", "community"];
const LARP_TYPES: LarpType[] = ["boffer", "theater", "other"];
const RADII = [10, 20, 30, 40, 50];

type Params = Record<string, string | string[] | undefined>;

function one(params: Params, key: string): string | undefined {
  const v = params[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
}

export function parseCalendarParams(params: Params): CalendarUrlState {
  const state: CalendarUrlState = {};
  const label = one(params, "loc")?.trim().slice(0, 80);
  const lat = Number(one(params, "lat"));
  const lng = Number(one(params, "lng"));
  if (label && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180)
    state.location = { label, lat, lng };
  const radius = Number(one(params, "r"));
  if (RADII.includes(radius)) state.radius = radius;
  const cat = one(params, "type");
  if (cat && (CATEGORIES as string[]).includes(cat)) state.category = cat as ListingCategory;
  const game = one(params, "game");
  if (game && game in GAME_TYPE_LABELS) state.gameType = game as GameType;
  const larp = one(params, "larp");
  if (larp && (LARP_TYPES as string[]).includes(larp)) state.larpType = larp as LarpType;
  const day = one(params, "day");
  const matchedDay = DAYS.find((d) => d.toLowerCase() === day?.toLowerCase());
  if (matchedDay) state.day = matchedDay;
  const view = one(params, "view");
  if (view === "month" || view === "week" || view === "map") state.view = view;
  const listing = one(params, "listing");
  if (listing && /^[\w-]{1,120}$/.test(listing)) state.listing = listing;
  if (one(params, "saved") === "1") state.savedOnly = true;
  if (one(params, "today") === "1" || one(params, "tonight") === "1") state.tonight = true;
  if (one(params, "new") === "1") state.beginner = true;
  if (one(params, "kids") === "1") state.kids = true;
  return state;
}

/** Writes the given keys into the current URL without reloading or adding history. */
// Panels add a history entry, and changes made while one is open (filters,
// "Find me a game") land on that entry. Going back to close the panel would
// put the old address back, so the newest one is carried over.
let latestHref: string | null = null;

/** Called when a panel opens: the address to keep once it closes. */
export function notePanelHref() {
  latestHref = window.location.href;
}

/** After a panel's history entry is gone, put back the newest address. */
export function restorePanelHref() {
  const href = latestHref;
  if (!href || href === window.location.href) return;
  if (new URL(href).pathname !== window.location.pathname) return;
  window.history.replaceState(window.history.state, "", href);
}

export function updateCalendarUrl(values: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value == null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`)
    window.history.replaceState(window.history.state, "", next);
  latestHref = window.location.href;
}

export function listingShareUrl(id: string): string {
  const url = new URL("/gaming-calendar", window.location.origin);
  url.searchParams.set("listing", id);
  return url.toString();
}

/** Opens the phone's share sheet, or copies the link where there isn't one. */
export async function shareLink(title: string, url: string): Promise<"shared" | "copied" | "failed"> {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "shared";
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

/** Quick links at the top of the calendar page ask the calendar below to switch views. */
export const CALENDAR_QUICK_EVENT = "gaming-calendar:quick";
/** Asks the Conventions list to unfold (phones show only a few at first). */
export const SHOW_ALL_CONVENTIONS_EVENT = "gaming-calendar:show-all-conventions";
export type CalendarQuickKind = "tonight" | "new" | "map";

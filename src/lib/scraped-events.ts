// Live event data pulled directly from source sites at request time (cached
// for a day via Next's fetch cache -- see `revalidate` below). Only sites
// that expose real structured event data get scraped here; everything else
// (Facebook-only groups, Meetup groups behind auth, one-off conventions)
// stays in the manually curated list at src/data/gaming-listings.ts.

export type ScrapedEvent = {
  id: string;
  title: string;
  venueName: string;
  city: string;
  startDate: string; // ISO
  cost: string;
  link: string;
  source: string;
  lat: number;
  lng: number;
};

// Both live-scraped sources are single fixed venues, so their coordinates
// (geocoded once via OpenStreetMap Nominatim) are hardcoded rather than
// looked up per event.
const TABLETOP_CINCY_COORDS = { lat: 39.34054, lng: -84.459264 }; // 4876 Union Centre Blvd, West Chester, OH
const FREE_PARKING_BAR_COORDS = { lat: 39.203153, lng: -84.547578 }; // 6200 Hamilton Ave, Cincinnati, OH

const REVALIDATE_SECONDS = 86400; // refresh scraped data at most once a day
const WINDOW_DAYS = 30;

type TribeEventsResponse = {
  events?: {
    id: number;
    title: string;
    url: string;
    start_date: string;
    cost?: string;
    venue?: { venue?: string; city?: string; state?: string };
  }[];
};

async function fetchTabletopCincyEvents(): Promise<ScrapedEvent[]> {
  try {
    const res = await fetch(
      "https://www.tabletopcincy.com/wp-json/tribe/events/v1/events?per_page=50",
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
    if (!res.ok) return [];
    const data: TribeEventsResponse = await res.json();
    return (data.events ?? []).map((e) => ({
      id: `ttc-${e.id}`,
      title: e.title,
      venueName: e.venue?.venue ?? "Tabletop Cincy",
      city: `${e.venue?.city ?? "West Chester"}, ${e.venue?.state ?? "OH"}`,
      startDate: e.start_date.replace(" ", "T"),
      cost: e.cost && e.cost.trim() ? e.cost : "See listing for cost",
      link: e.url,
      source: "Tabletop Cincy",
      ...TABLETOP_CINCY_COORDS,
    }));
  } catch {
    return [];
  }
}

type SquarespaceEventsResponse = {
  upcoming?: {
    id: string;
    title: string;
    startDate: number;
    fullUrl: string;
  }[];
};

async function fetchFreeParkingEvents(): Promise<ScrapedEvent[]> {
  try {
    const res = await fetch(
      "https://www.freeparkingbar.com/events?format=json",
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
    if (!res.ok) return [];
    const data: SquarespaceEventsResponse = await res.json();
    return (data.upcoming ?? []).map((e) => ({
      id: `fp-${e.id}`,
      title: e.title,
      venueName: "Free Parking: Bar | Board Games | Bites",
      city: "Cincinnati, OH",
      startDate: new Date(e.startDate).toISOString(),
      cost: "Free",
      link: `https://www.freeparkingbar.com${e.fullUrl}`,
      source: "Free Parking Bar",
      ...FREE_PARKING_BAR_COORDS,
    }));
  } catch {
    return [];
  }
}

export async function getScrapedEvents(): Promise<ScrapedEvent[]> {
  const [tabletopCincy, freeParking] = await Promise.all([
    fetchTabletopCincyEvents(),
    fetchFreeParkingEvents(),
  ]);

  const now = Date.now();
  const windowEnd = now + WINDOW_DAYS * 24 * 60 * 60 * 1000;

  return [...tabletopCincy, ...freeParking]
    .filter((e) => {
      const t = new Date(e.startDate).getTime();
      return !Number.isNaN(t) && t >= now - 60 * 60 * 1000 && t <= windowEnd;
    })
    .sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    );
}

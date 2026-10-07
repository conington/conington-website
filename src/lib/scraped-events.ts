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

// The live-scraped sources are single fixed venues, so their coordinates
// (geocoded once via OpenStreetMap Nominatim) are hardcoded rather than
// looked up per event.
const TABLETOP_CINCY_COORDS = { lat: 39.34054, lng: -84.459264 }; // 4876 Union Centre Blvd, West Chester, OH
const FREE_PARKING_BAR_COORDS = { lat: 39.203153, lng: -84.547578 }; // 6200 Hamilton Ave, Cincinnati, OH
const WOODBURN_GAMES_COORDS = { lat: 39.129061, lng: -84.477161 }; // 2803 Woodburn Ave, Cincinnati, OH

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

// Square Online's public catalog (no login). Events and Recurring Events are
// store categories; each night is its own product with product_type "event".
const WOODBURN_PRODUCTS_URL =
  "https://cdn5.editmysite.com/app/store/api/v28/editor/users/155696728/sites/341526769184861862/products";
const WOODBURN_CATEGORY_IDS = [
  "QMBLMVMZ64HHKTWSSROVM7EW", // Events -- /shop/events
  "WKM7DEAXEL3EOB7GG5EF6LES", // Recurring Events
];

type SquareEventProduct = {
  id: string;
  name: string;
  visibility?: string;
  product_type?: string;
  absolute_site_link?: string;
  site_link?: string;
  price?: { low?: number; low_formatted?: string };
  product_type_details?: {
    start_date?: string;
    start_time?: string;
  };
};

type SquareProductsResponse = {
  data?: SquareEventProduct[];
  meta?: { pagination?: { total_pages?: number } };
};

// Square publishes each occurrence as its own item ("Weekly Commander" on
// 10/14, again on 10/21, and so on) with start_date and start_time. There
// is no separate recurrence rule on the item, so we list the dates the
// store shows and let the shared 30-day window keep the upcoming ones.
function woodburnStartDate(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const match = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2];
  const ampm = match[3].toUpperCase();
  if (hour < 1 || hour > 12) return null;
  if (ampm === "PM" && hour !== 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  // Naive venue-local timestamp, same shape as Tabletop Cincy's start_date,
  // so the calendar shows the store's clock time.
  return `${date}T${String(hour).padStart(2, "0")}:${minute}:00`;
}

function woodburnLink(product: SquareEventProduct): string | null {
  if (product.absolute_site_link) return product.absolute_site_link;
  if (!product.site_link) return null;
  return `https://www.woodburngames.com/${product.site_link.replace(/^\//, "")}`;
}

function woodburnCost(price: SquareEventProduct["price"]): string {
  const formatted = price?.low_formatted?.trim();
  if (formatted) return formatted;
  // Square omits low_formatted when the price is $0 (book club, trivia).
  if (typeof price?.low === "number") {
    return price.low === 0 ? "Free" : `$${price.low.toFixed(2)}`;
  }
  return "See listing for cost";
}

function woodburnProductToEvent(product: SquareEventProduct): ScrapedEvent | null {
  if (product.visibility !== "visible") return null;
  if (product.product_type !== "event") return null;
  const details = product.product_type_details;
  if (!details?.start_date || !details.start_time) return null;
  const startDate = woodburnStartDate(details.start_date, details.start_time);
  const link = woodburnLink(product);
  const title = product.name?.trim();
  if (!startDate || !link || !title) return null;
  return {
    id: `wb-${product.id}`,
    title,
    venueName: "Woodburn Games",
    city: "Cincinnati, OH",
    startDate,
    cost: woodburnCost(product.price),
    link,
    source: "Woodburn Games",
    ...WOODBURN_GAMES_COORDS,
  };
}

async function fetchWoodburnCategory(categoryId: string): Promise<SquareEventProduct[]> {
  const products: SquareEventProduct[] = [];
  for (let page = 1; page <= 20; page++) {
    const url = new URL(WOODBURN_PRODUCTS_URL);
    url.searchParams.set("per_page", "100");
    url.searchParams.set("page", String(page));
    url.searchParams.append("categories[]", categoryId);
    const res = await fetch(url, { next: { revalidate: REVALIDATE_SECONDS } });
    if (!res.ok) throw new Error(`Woodburn catalog ${res.status}`);
    const data: SquareProductsResponse = await res.json();
    products.push(...(data.data ?? []));
    const totalPages = data.meta?.pagination?.total_pages ?? 1;
    if (page >= totalPages) break;
  }
  return products;
}

async function fetchWoodburnEvents(): Promise<ScrapedEvent[]> {
  try {
    const categories = await Promise.all(
      WOODBURN_CATEGORY_IDS.map((id) => fetchWoodburnCategory(id)),
    );
    const byId = new Map<string, SquareEventProduct>();
    for (const product of categories.flat()) {
      if (!byId.has(product.id)) byId.set(product.id, product);
    }
    return [...byId.values()].flatMap((product) => {
      const event = woodburnProductToEvent(product);
      return event ? [event] : [];
    });
  } catch {
    return [];
  }
}

export async function getScrapedEvents(): Promise<ScrapedEvent[]> {
  const [tabletopCincy, freeParking, woodburn] = await Promise.all([
    fetchTabletopCincyEvents(),
    fetchFreeParkingEvents(),
    fetchWoodburnEvents(),
  ]);

  const now = Date.now();
  const windowEnd = now + WINDOW_DAYS * 24 * 60 * 60 * 1000;

  return [...tabletopCincy, ...freeParking, ...woodburn]
    .filter((e) => {
      const t = new Date(e.startDate).getTime();
      return !Number.isNaN(t) && t >= now - 60 * 60 * 1000 && t <= windowEnd;
    })
    .sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    );
}

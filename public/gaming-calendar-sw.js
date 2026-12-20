// Service worker for the installable Gaming Calendar. Registered with scope
// /gaming-calendar, so it only ever runs for the calendar page -- the rest of
// conington.org (vendor application, games, API routes) is never touched.
//
// - The calendar page: network first, so listings are always fresh when
//   there is signal. The last good copy is kept for when there isn't.
// - Build files (/_next/static) and app icons: cache first. Their names
//   change on every deploy, so a cached copy is never stale.
// - Images (/_next/image): served from cache if there, refreshed in the
//   background.
// - Everything else (API routes, other sites, form posts): left alone.

const VERSION = "v2";
const PAGE_CACHE = `calendar-page-${VERSION}`;
// The offline page and icons live in their own cache that is never trimmed.
const SHELL_CACHE = `calendar-shell-${VERSION}`;
const ASSET_CACHE = `calendar-assets-${VERSION}`;
const PAGE_KEY = "/gaming-calendar";
const OFFLINE_URL = "/gaming-calendar-app/offline.html";
const NETWORK_TIMEOUT_MS = 6000;
const MAX_ASSETS = 150;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll([
          OFFLINE_URL,
          "/gaming-calendar-app/icon-192.png",
          "/gaming-calendar-app/apple-touch-icon.png",
        ]),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k.startsWith("calendar-") && k !== PAGE_CACHE && k !== ASSET_CACHE && k !== SHELL_CACHE,
            )
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCalendarPage(url) {
  return url.pathname === PAGE_KEY || url.pathname === `${PAGE_KEY}/`;
}

function isCacheFirstAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/gaming-calendar-app/");
}

// Keeps the asset cache under MAX_ASSETS, oldest first, but never drops a
// file the saved calendar page itself uses, so the offline copy always has
// its scripts, styles and images.
async function trimAssets() {
  const cache = await caches.open(ASSET_CACHE);
  const keys = await cache.keys();
  if (keys.length <= MAX_ASSETS) return;
  let pageHtml = "";
  const page = await (await caches.open(PAGE_CACHE)).match(PAGE_KEY);
  if (page) pageHtml = (await page.text()).replace(/&amp;/g, "&");
  let excess = keys.length - MAX_ASSETS;
  for (const request of keys) {
    if (excess <= 0) break;
    const url = new URL(request.url);
    if (pageHtml && pageHtml.includes(url.pathname + url.search)) continue;
    await cache.delete(request);
    excess--;
  }
}

async function pageNetworkFirst(request) {
  const cache = await caches.open(PAGE_CACHE);
  const cached = await cache.match(PAGE_KEY);
  // Only the plain calendar is saved for offline. A shared link with a
  // search or filters in it is server-rendered for that view.
  const plain = new URL(request.url).search === "";
  const network = fetch(request).then(async (response) => {
    if (response.ok && plain) await cache.put(PAGE_KEY, response.clone());
    return response;
  });
  try {
    // With no saved copy, wait as long as the network takes: a slow
    // connection is not the same as no connection.
    if (!cached) return await network;
    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS);
    });
    const response = await Promise.race([network, timeout]);
    clearTimeout(timer);
    return response || cached;
  } catch {
    if (cached) return cached;
    const offline = await caches.match(OFFLINE_URL);
    return offline || Response.error();
  }
}

async function assetCacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(ASSET_CACHE);
    await cache.put(request, response.clone());
    trimAssets();
  }
  return response;
}

async function imageStaleWhileRevalidate(event) {
  const cache = await caches.open(ASSET_CACHE);
  // Next's image responses vary on Accept, and the copy saved on first
  // visit was fetched with a different Accept header than an <img> sends.
  const cached = await cache.match(event.request, { ignoreVary: true });
  const refresh = fetch(event.request)
    .then((response) => {
      if (response.ok) cache.put(event.request, response.clone()).then(trimAssets);
      return response;
    })
    .catch(() => cached);
  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }
  return refresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // React Server Component payloads for client-side navigation: let Next
  // handle those itself.
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate" && isCalendarPage(url)) {
    event.respondWith(pageNetworkFirst(request));
  } else if (isCacheFirstAsset(url)) {
    event.respondWith(assetCacheFirst(request));
  } else if (url.pathname === "/_next/image") {
    event.respondWith(imageStaleWhileRevalidate(event));
  }
});

// The first visit loads the page and its files before this worker is in
// control, so nothing gets cached. The page sends its own file list once
// the worker is ready, so the calendar works offline from the first visit.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "cache-calendar") return;
  event.waitUntil(
    (async () => {
      const pageCache = await caches.open(PAGE_CACHE);
      if (!(await pageCache.match(PAGE_KEY))) {
        try {
          const response = await fetch(PAGE_KEY, { credentials: "same-origin" });
          if (response.ok) await pageCache.put(PAGE_KEY, response);
        } catch {
          // offline right now; the next online visit will fill it in
        }
      }
      const assetCache = await caches.open(ASSET_CACHE);
      const urls = (Array.isArray(data.urls) ? data.urls : [])
        .map((u) => {
          try {
            return new URL(u, self.location.origin);
          } catch {
            return null;
          }
        })
        .filter((u) => u && u.origin === self.location.origin && (isCacheFirstAsset(u) || u.pathname === "/_next/image"));
      await Promise.all(
        urls.map(async (u) => {
          if (await assetCache.match(u.href)) return;
          try {
            const response = await fetch(u.href);
            if (response.ok) await assetCache.put(u.href, response);
          } catch {
            // skip anything that fails
          }
        }),
      );
      await trimAssets();
    })(),
  );
});

import { CALENDAR_APP } from "@/lib/gaming-calendar-app";

// Web app manifest for the installable Gaming Calendar. Served from here
// (not app/manifest.ts) so only the calendar page links it -- the rest of
// the site doesn't offer itself as this app.
export const dynamic = "force-static";

export function GET() {
  const icons = `${CALENDAR_APP.iconDir}`;
  const manifest = {
    id: CALENDAR_APP.startUrl,
    name: CALENDAR_APP.name,
    short_name: CALENDAR_APP.shortName,
    description: CALENDAR_APP.description,
    start_url: CALENDAR_APP.startUrl,
    scope: CALENDAR_APP.startUrl,
    display: "standalone",
    background_color: CALENDAR_APP.backgroundColor,
    theme_color: CALENDAR_APP.themeColor,
    categories: ["entertainment", "games", "lifestyle"],
    icons: [
      { src: `${icons}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${icons}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: `${icons}/icon-maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // Long-press the app icon for these (Android and installed PWAs).
    shortcuts: [
      { name: "Today", short_name: "Today", url: "/gaming-calendar?today=1#calendar", icons: [{ src: `${icons}/icon-192.png`, sizes: "192x192" }] },
      { name: "Map", short_name: "Map", url: "/gaming-calendar#calendar-map", icons: [{ src: `${icons}/icon-192.png`, sizes: "192x192" }] },
      { name: "My Week", short_name: "My Week", url: "/gaming-calendar?saved=1#calendar", icons: [{ src: `${icons}/icon-192.png`, sizes: "192x192" }] },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}

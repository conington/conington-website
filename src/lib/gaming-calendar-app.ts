// One place for the Gaming Calendar app's name, colors, and paths. Rename
// the app here and the manifest, home-screen title, and install prompt all
// follow.
export const CALENDAR_APP = {
  name: "CONington Gaming Calendar",
  /** Shown under the home-screen icon, so keep it short (about 12 characters). */
  shortName: "CONington Games",
  description:
    "Tabletop game nights, groups, and conventions near you, from CONington in Covington, KY.",
  startUrl: "/gaming-calendar",
  manifestUrl: "/gaming-calendar/manifest.webmanifest",
  serviceWorkerUrl: "/gaming-calendar-sw.js",
  /** The service worker only controls the calendar, never the rest of the site. */
  serviceWorkerScope: "/gaming-calendar",
  themeColor: "#000000",
  backgroundColor: "#000000",
  iconDir: "/gaming-calendar-app",
} as const;

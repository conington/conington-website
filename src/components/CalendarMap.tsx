"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Listing } from "@/data/gaming-listings";

// The calendar's map view: one pin per place, on free OpenStreetMap tiles
// (no key). Loaded only in the browser.

const PINK = "#ea4383";
const INK = "#000000";

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function safeHref(link: string): string | null {
  if (/^\/(?!\/)/.test(link)) return link;
  return /^https:\/\//i.test(link) ? link : null;
}

// Several nights at one store share a pin: group by rounded coordinates.
function groupByPlace(listings: Listing[]) {
  const places = new Map<string, { lat: number; lng: number; items: Listing[] }>();
  for (const l of listings) {
    if (l.lat == null || l.lng == null) continue;
    const key = `${l.lat.toFixed(4)},${l.lng.toFixed(4)}`;
    const place = places.get(key) ?? { lat: l.lat, lng: l.lng, items: [] };
    place.items.push(l);
    places.set(key, place);
  }
  return [...places.values()];
}

function popupHtml(items: Listing[]): string {
  const first = items[0];
  const where = escapeHtml(first.venue ? `${first.venue}, ${first.city}` : first.city);
  const rows = items
    .slice(0, 6)
    .map((l) => {
      const href = safeHref(l.link);
      const name = escapeHtml(l.name);
      const title = href
        ? `<a href="${escapeHtml(href)}"${href.startsWith("/") ? "" : ' target="_blank" rel="noopener noreferrer"'} style="color:${INK};font-weight:700">${name}</a>`
        : `<strong>${name}</strong>`;
      return `<div style="margin-top:6px">${title}<div style="font-size:12px;opacity:.75">${escapeHtml(l.schedule)}</div></div>`;
    })
    .join("");
  const more = items.length > 6 ? `<div style="margin-top:6px;font-size:12px">+ ${items.length - 6} more here</div>` : "";
  return `<div style="font-family:inherit;max-width:240px"><div style="font-size:11px;text-transform:uppercase;letter-spacing:.05em;opacity:.6">${where}</div>${rows}${more}</div>`;
}

export function CalendarMap({
  listings,
  origin,
  onVisibleChange,
  className = "h-[60vh] min-h-[320px]",
  caption = true,
}: {
  listings: Listing[];
  origin: { lat: number; lng: number } | null;
  /** Called with the ids of the listings inside the map's view after each pan or zoom. */
  onVisibleChange?: (ids: string[]) => void;
  className?: string;
  /** False for the small preview map, which opens the full one when tapped. */
  caption?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const [failed, setFailed] = useState(false);
  // The latest listings and callback, for the map's own move handler.
  const latest = useRef({ listings, origin, onVisibleChange });
  useEffect(() => {
    latest.current = { listings, origin, onVisibleChange };
  });

  function reportVisible() {
    const m = map.current;
    const { listings: current, onVisibleChange: report } = latest.current;
    if (!m || !report) return;
    const bounds = m.getBounds();
    report(
      current
        .filter((l) => l.lat != null && l.lng != null && bounds.contains([l.lat, l.lng]))
        .map((l) => l.id),
    );
  }

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let resize: ResizeObserver | null = null;
    import("leaflet").then((L) => {
      if (cancelled || !box.current || map.current) return;
      leaflet.current = L;
      // On touch screens one finger scrolls the page, not the map, until
      // the visitor taps the map. Otherwise a map this high traps the swipe.
      const touch = L.Browser.mobile || L.Browser.touch;
      const m = L.map(box.current, { scrollWheelZoom: false, dragging: !touch });
      if (touch) m.once("click", () => m.dragging.enable());
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      layer.current = L.layerGroup().addTo(m);
      map.current = m;
      m.on("moveend", reportVisible);
      // Draw the pins now that the map exists.
      const el = box.current;
      el.dispatchEvent(new Event("calendar-map-ready"));
      // A map built while hidden (an uncovered search first) has no size.
      // When it shows, fix its size and draw again so the pins fit.
      let lastWidth = el.clientWidth;
      resize = new ResizeObserver(() => {
        const width = el.clientWidth;
        if (width === lastWidth) return;
        const wasHidden = lastWidth === 0;
        lastWidth = width;
        m.invalidateSize();
        if (wasHidden && width > 0) el.dispatchEvent(new Event("calendar-map-ready"));
      });
      resize.observe(el);
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      resize?.disconnect();
      map.current?.remove();
      map.current = null;
      layer.current = null;
    };
  }, []);

  // Redraw (and refit) only when the set of listings or the search point
  // changes, not on every new array, so a visitor's zoom survives the
  // Today view's once-a-minute refresh.
  const listingKey = listings.map((l) => l.id).join("|");
  const originKey = origin ? `${origin.lat},${origin.lng}` : "";
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    function draw() {
      const L = leaflet.current;
      const m = map.current;
      const group = layer.current;
      if (!L || !m || !group) return;
      group.clearLayers();
      const { listings: current, origin } = latest.current;
      const places = groupByPlace(current);
      for (const place of places) {
        L.circleMarker([place.lat, place.lng], {
          radius: place.items.length > 1 ? 9 : 7,
          color: INK,
          weight: 2,
          fillColor: PINK,
          fillOpacity: 0.9,
        })
          .bindPopup(popupHtml(place.items))
          .addTo(group);
      }
      if (origin) {
        // The dragon knight marks the spot you searched from.
        L.marker([origin.lat, origin.lng], {
          icon: L.divIcon({
            className: "calendar-dragon-pin",
            html: '<img src="/dragon-pin.png" alt="" width="36" height="36">',
            iconSize: [36, 36],
            iconAnchor: [18, 32],
          }),
          keyboard: false,
          zIndexOffset: 1000,
        })
          .bindTooltip("You searched here")
          .addTo(group);
      }
      const points: [number, number][] = places.map((p) => [p.lat, p.lng]);
      if (origin) points.push([origin.lat, origin.lng]);
      if (points.length === 0) m.setView([39.0837, -84.5086], 9);
      else if (points.length === 1) m.setView(points[0], 12);
      else m.fitBounds(L.latLngBounds(points), { padding: [24, 24], maxZoom: 13 });
      reportVisible();
    }
    draw();
    el.addEventListener("calendar-map-ready", draw);
    return () => el.removeEventListener("calendar-map-ready", draw);
  }, [listingKey, originKey]);

  const pinned = listings.filter((l) => l.lat != null && l.lng != null).length;

  if (failed) return <MapUnavailable />;

  return (
    <div>
      <div
        ref={box}
        role="region"
        aria-label="Map of game nights and stores"
        className={`relative z-0 w-full border-2 border-paper ${className}`}
      />
      {caption && (
      <p className="mt-2 font-mono text-xs text-paper/60">
        {pinned} {pinned === 1 ? "listing" : "listings"} on the map. Tap a pin for details. On a phone, tap the map once to move it.
        {pinned < listings.length && ` ${listings.length - pinned} more have no exact address yet.`}
      </p>
      )}
    </div>
  );
}

export function MapUnavailable() {
  return (
    <p className="text-paper/70">
      The map needs a connection. Try again once you have signal, or use Week
      or Month view.
    </p>
  );
}

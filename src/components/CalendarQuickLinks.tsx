"use client";

import type { MouseEvent } from "react";
import { CALENDAR_QUICK_EVENT, type CalendarQuickKind } from "@/lib/calendar-url";

type QuickLink = {
  label: string;
  /** Turns this filter on in the calendar below. Missing for plain links. */
  kind?: CalendarQuickKind;
  param?: [string, string];
  href: string;
  primary?: boolean;
  /** Left off phones, where the filters and the form below cover it. */
  desktopOnly?: boolean;
};

const QUICK_LINKS: QuickLink[] = [
  { label: "On today", kind: "tonight", param: ["today", "1"], href: "/gaming-calendar?today=1#calendar", primary: true },
  { label: "Map", kind: "map", href: "/gaming-calendar#calendar-map" },
  { label: "New players welcome", kind: "new", param: ["new", "1"], href: "/gaming-calendar?new=1#calendar", desktopOnly: true },
  { label: "Add your game", href: "#add-listing", desktopOnly: true },
];

function openQuick(event: MouseEvent<HTMLAnchorElement>, link: QuickLink) {
  if (!link.kind) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  // The calendar keeps the visitor's search and switches in place. It
  // cancels the event to say it handled it.
  const handled = !window.dispatchEvent(
    new CustomEvent(CALENDAR_QUICK_EVENT, { detail: link.kind, cancelable: true }),
  );
  if (handled) {
    document
      .getElementById(link.kind === "map" ? "calendar-map" : "calendar")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  // No calendar on screen: reload with the filter added to the current search.
  const url = new URL(window.location.href);
  if (link.param) url.searchParams.set(link.param[0], link.param[1]);
  url.hash = link.kind === "map" ? "calendar-map" : "calendar";
  window.location.assign(url.toString());
}

export function CalendarQuickLinks() {
  return (
    <nav aria-label="Jump to" className="mt-5 flex flex-wrap gap-3">
      {QUICK_LINKS.map((link) => (
        <a
          key={link.label}
          href={link.href}
          onClick={(event) => openQuick(event, link)}
          className={`${link.desktopOnly ? "hidden sm:inline-flex " : ""}${
            link.primary
              ? "inline-flex min-h-12 items-center border-2 border-paper bg-paper px-4 font-display text-lg tracking-[0.12em] text-ink uppercase hover:border-pink hover:bg-pink sm:text-xl"
              : "inline-flex min-h-12 items-center border-2 border-paper px-4 font-display text-lg tracking-[0.12em] text-paper uppercase hover:border-pink hover:text-pink sm:text-xl"
          }`}
        >
          {link.label}
        </a>
      ))}
    </nav>
  );
}

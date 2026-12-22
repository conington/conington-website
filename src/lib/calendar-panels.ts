"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// Every calendar action (search, filters, map, month, My Week, conventions,
// add an event) opens as a panel over the calendar and closes back to it.
// Panels live in different components, so opening one is a window event:
// the owner of that panel opens it and every other owner closes theirs.

export type CalendarPanelName =
  | "search"
  | "filters"
  | "map"
  | "month"
  | "myweek"
  | "conventions"
  | "add"
  | "metros"
  | "list"
  | "app";

const PANEL_EVENT = "conington:calendar-panel";

export function openCalendarPanel(name: CalendarPanelName | null) {
  window.dispatchEvent(new CustomEvent(PANEL_EVENT, { detail: name }));
}

/** The open panel among `names` (or null), plus a setter that opens one for everyone. */
export function useCalendarPanel(
  names: readonly CalendarPanelName[],
  initial: CalendarPanelName | null = null,
): [CalendarPanelName | null, (name: CalendarPanelName | null) => void] {
  const [open, setOpen] = useState<CalendarPanelName | null>(initial);
  const key = names.join(",");
  useEffect(() => {
    const mine = key.split(",");
    const onPanel = (event: Event) => {
      const name = (event as CustomEvent<CalendarPanelName | null>).detail;
      setOpen(name && mine.includes(name) ? name : null);
    };
    window.addEventListener(PANEL_EVENT, onPanel);
    return () => window.removeEventListener(PANEL_EVENT, onPanel);
  }, [key]);
  return [open, openCalendarPanel];
}

// How many nights are in My Week (saved plus followed). The calendar
// works it out; the dragon menu shows it on its My Week button.
let myWeekCount = 0;
const countListeners = new Set<() => void>();
export function setMyWeekCount(n: number) {
  if (n === myWeekCount) return;
  myWeekCount = n;
  countListeners.forEach((l) => l());
}
export function useMyWeekCount(): number {
  return useSyncExternalStore(
    (l) => {
      countListeners.add(l);
      return () => countListeners.delete(l);
    },
    () => myWeekCount,
    () => 0,
  );
}

"use client";

import { useLayoutEffect } from "react";

const KEY = "conington-calendar-splash";

/**
 * The splash's inline script only runs on a full page load. Coming back to
 * the calendar through a site link renders the splash again without it, so
 * this does the same once-per-visit check and tap-to-skip in the browser.
 */
export function CalendarSplashGuard() {
  useLayoutEffect(() => {
    const splash = document.getElementById("calendar-splash");
    if (!splash) return;
    const skip = () => splash.setAttribute("data-seen", "");
    splash.addEventListener("click", skip);
    // The inline script already handled a full load.
    if (!splash.hasAttribute("data-checked")) {
      splash.setAttribute("data-checked", "");
      try {
        if (sessionStorage.getItem(KEY)) skip();
        else sessionStorage.setItem(KEY, "1");
      } catch {
        skip();
      }
    }
    return () => splash.removeEventListener("click", skip);
  }, []);
  return null;
}

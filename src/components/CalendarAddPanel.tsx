"use client";

import { useEffect, type ReactNode } from "react";
import { CalendarPanel } from "@/components/CalendarPanel";
import { openCalendarPanel, useCalendarPanel } from "@/lib/calendar-panels";

const PANELS = ["add"] as const;

/** "Add an event" opens the suggest form over the calendar. #add-listing links open it too. */
export function CalendarAddPanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useCalendarPanel(PANELS);
  useEffect(() => {
    const fromHash = () => {
      if (window.location.hash === "#add-listing") {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        openCalendarPanel("add");
      }
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  return (
    <CalendarPanel keepMounted closeOnBackdrop={false} open={open === "add"} title="Add an event" onClose={() => setOpen(null)}>
      <p className="mb-4 text-sm text-paper/70">
        Running a game night, club, or convention near one of our cities? Tell us about it and we&rsquo;ll review and
        add it by hand. That keeps the list accurate and spam-free.
      </p>
      {children}
    </CalendarPanel>
  );
}

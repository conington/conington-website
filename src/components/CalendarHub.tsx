"use client";

import Image from "next/image";
import Link from "next/link";
import { openCalendarPanel, useMyWeekCount, type CalendarPanelName } from "@/lib/calendar-panels";

// The calendar's menu: the CONington dragon with the calendar's name, and
// a button on each side for every part of the calendar. Each one opens a
// panel over the calendar; today's games sit right below.

type HubButton = { label: string; panel: CalendarPanelName; primary?: boolean; place: string };

// Six round buttons in a ring around the dragon and the title: two above
// (the first two), one on each side of the dragon, one on each side of the title.
const BUTTONS: HubButton[] = [
  { label: "Find me a game", panel: "quiz", place: "" },
  { label: "My Week", panel: "myweek", place: "" },
  { label: "Map", panel: "map", place: "col-start-1 row-start-2" },
  { label: "Conventions", panel: "conventions", place: "col-start-4 row-start-2" },
  { label: "Month", panel: "month", place: "col-start-1 row-start-3" },
  { label: "Add an event", panel: "add", primary: true, place: "col-start-4 row-start-3" },
];

function HubCircle({ b, saved }: { b: HubButton; saved: number }) {
  return (
    <button
      type="button"
      onClick={() => openCalendarPanel(b.panel)}
      aria-haspopup="dialog"
      className={`group relative z-10 flex w-[5.5rem] flex-col items-center gap-1 self-center text-center sm:w-32 ${b.place}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-16 w-16 items-center justify-center rounded-[50%] border-2 transition-colors sm:h-24 sm:w-24 ${
          b.primary
            ? "border-pink bg-pink text-ink group-hover:border-paper group-hover:bg-paper"
            : "border-paper/70 bg-ink text-paper group-hover:border-paper group-hover:bg-paper group-hover:text-ink"
        }`}
      >
        <HubIcon panel={b.panel} />
      </span>
      <span className="font-display text-sm leading-tight tracking-wider text-paper uppercase sm:text-lg">
        {b.panel === "myweek" && saved > 0 ? `${b.label} (${saved})` : b.label}
      </span>
    </button>
  );
}

// Simple line icons drawn here, so nothing new is loaded.
function HubIcon({ panel }: { panel: CalendarPanelName }) {
  const common = { width: 28, height: 28, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, className: "sm:h-10 sm:w-10" };
  switch (panel) {
    case "quiz":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <circle cx="9" cy="9" r="1.2" fill="currentColor" />
          <circle cx="15" cy="15" r="1.2" fill="currentColor" />
          <circle cx="15" cy="9" r="1.2" fill="currentColor" />
          <circle cx="9" cy="15" r="1.2" fill="currentColor" />
        </svg>
      );
    case "map":
      return (
        <svg {...common}>
          <path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" />
          <circle cx="12" cy="10" r="2.2" />
        </svg>
      );
    case "month":
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="15" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      );
    case "myweek":
      return (
        <svg {...common}>
          <path d="M6 3h12v18l-6-4-6 4z" />
        </svg>
      );
    case "conventions":
      return (
        <svg {...common}>
          <path d="M4 20V9l8-5 8 5v11" />
          <path d="M9 20v-6h6v6" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
  }
}

export function CalendarHub() {
  const saved = useMyWeekCount();
  return (
    <nav aria-label="Calendar menu" className="mx-auto max-w-4xl">
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_minmax(0,1fr)_5.5rem] grid-rows-[auto_auto_auto] items-center gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)_8rem] sm:gap-x-6 sm:gap-y-3">
        {/* The top pair sits a third of the way in from each side. */}
        <div className="col-span-4 row-start-1 flex justify-evenly">
          {BUTTONS.slice(0, 2).map((b) => (
            <HubCircle key={b.panel} b={b} saved={saved} />
          ))}
        </div>
        {BUTTONS.slice(2).map((b) => (
          <HubCircle key={b.panel} b={b} saved={saved} />
        ))}
        <div className="col-span-2 col-start-2 row-start-2 flex justify-center">
          {/* The art has wide empty margins, so it is scaled up to fill its space. */}
          <Image
            src="/logo-v2.png"
            alt="The CONington dragon knight"
            width={1000}
            height={1000}
            priority
            className="pointer-events-none h-auto w-full max-w-[200px] scale-[1.3] sm:max-w-[280px]"
          />
        </div>
        <h1 className="col-span-2 col-start-2 row-start-3 text-center leading-none">
          <span className="font-blackletter block text-4xl text-paper min-[400px]:text-5xl sm:text-7xl">CONington</span>
          <span className="font-display mt-1 block text-lg tracking-[0.1em] text-pink uppercase min-[380px]:text-xl min-[400px]:text-2xl min-[400px]:tracking-[0.14em] sm:text-5xl sm:tracking-[0.2em]">
            Gaming Calendar
          </span>
        </h1>
      </div>
      <p className="mx-auto mt-4 max-w-xl text-center text-sm text-paper/70 sm:text-base">
        Game nights, clubs and conventions run by local hosts. Free, checked by hand, no sign-up.
      </p>
    </nav>
  );
}

/** A slim slot for CONington's own news, above or below the calendar. */
export function CalendarBanner({ position }: { position: "top" | "bottom" }) {
  if (position === "top") {
    return (
      <aside aria-label="CONington news" className="mx-auto max-w-5xl px-1 py-2">
        {/* A torn flyer stuck to the page. */}
        <Link
          href="/the-conington-post#signup"
          className="torn-flyer group flex -rotate-1 flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-paper px-4 pt-4 pb-5 text-ink sm:px-8 sm:pt-5 sm:pb-6"
        >
          <span className="min-w-0">
            <span className="font-blackletter block text-4xl leading-none sm:text-5xl">CONington 2027</span>
            <span className="font-display mt-1 block text-lg leading-tight tracking-[0.12em] uppercase sm:text-2xl">
              Oct 8-10 &middot; Covington, KY
            </span>
          </span>
          <span className="font-display shrink-0 rotate-3 border-2 border-ink bg-pink px-3 py-1 text-base tracking-widest text-ink uppercase transition-transform group-hover:rotate-0 sm:text-xl">
            Be first to know
          </span>
        </Link>
      </aside>
    );
  }
  return (
    <aside aria-label="Add your game" className="mx-auto max-w-5xl">
      <button
        type="button"
        onClick={() => openCalendarPanel("add")}
        aria-haspopup="dialog"
        className="flex min-h-14 w-full items-center justify-between gap-3 border-2 border-paper/40 px-4 py-2 text-left text-paper hover:border-paper sm:min-h-16 sm:px-6"
      >
        <span className="min-w-0">
          <span className="font-display block text-lg leading-tight tracking-widest uppercase sm:text-2xl">
            Run a game night?
          </span>
          <span className="block text-xs text-paper/70 sm:text-sm">Add it to the calendar. It&rsquo;s free.</span>
        </span>
        <span className="font-display shrink-0 text-base tracking-widest uppercase sm:text-lg">Add it</span>
      </button>
    </aside>
  );
}

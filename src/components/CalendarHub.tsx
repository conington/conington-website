"use client";

import Image from "next/image";
import Link from "next/link";
import { openCalendarPanel, useMyWeekCount, type CalendarPanelName } from "@/lib/calendar-panels";

// The calendar's menu: the CONington dragon with the calendar's name, and
// a button on each side for every part of the calendar. Each one opens a
// panel over the calendar; today's games sit right below.

type HubButton = { label: string; panel: CalendarPanelName; primary?: boolean };

// Three round buttons on each side of the dragon, each with its name.
const LEFT: HubButton[] = [
  { label: "Find me a game", panel: "quiz" },
  { label: "Map", panel: "map" },
  { label: "Month", panel: "month" },
];
const RIGHT: HubButton[] = [
  { label: "My Week", panel: "myweek" },
  { label: "Conventions", panel: "conventions" },
  { label: "Add an event", panel: "add", primary: true },
];

function HubButtons({ buttons, side }: { buttons: HubButton[]; side: "left" | "right" }) {
  const saved = useMyWeekCount();
  return (
    <ul className={`relative z-10 flex flex-col justify-center gap-3 sm:gap-5 ${side === "left" ? "items-end" : "items-start"}`}>
      {buttons.map((b, i) => (
        <li key={b.panel} className={i === 1 ? (side === "left" ? "-mr-2 sm:-mr-8" : "-ml-2 sm:-ml-8") : ""}>
          <button
            type="button"
            onClick={() => openCalendarPanel(b.panel)}
            aria-haspopup="dialog"
            className="group flex w-24 flex-col items-center gap-1 text-center sm:w-32"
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
        </li>
      ))}
    </ul>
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
  return (
    <nav aria-label="Calendar menu" className="mx-auto max-w-4xl">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-1 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,14rem)] sm:gap-6">
        <HubButtons buttons={LEFT} side="left" />
        <div className="flex justify-center">
          {/* The art has wide empty margins, so it is scaled up to fill its column. */}
          <Image
            src="/logo-v2.png"
            alt="The CONington dragon knight"
            width={1000}
            height={1000}
            priority
            className="pointer-events-none h-auto w-full max-w-[300px] scale-[1.35] sm:scale-125"
          />
        </div>
        <HubButtons buttons={RIGHT} side="right" />
      </div>
      <h1 className="mt-4 text-center leading-none sm:mt-6">
        <span className="font-blackletter block text-5xl text-paper sm:text-7xl">CONington</span>
        <span className="font-display mt-1 block text-3xl tracking-[0.2em] text-pink uppercase sm:text-5xl">
          Gaming Calendar
        </span>
      </h1>
      <p className="mx-auto mt-3 max-w-xl text-center text-sm text-paper/70 sm:text-base">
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

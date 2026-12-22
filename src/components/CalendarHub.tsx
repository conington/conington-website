"use client";

import Image from "next/image";
import Link from "next/link";
import { openCalendarPanel, type CalendarPanelName } from "@/lib/calendar-panels";

// The calendar's menu: the CONington dragon with the calendar's name, and
// a button on each side for every part of the calendar. Each one opens a
// panel over the calendar; today's games sit right below.

type HubButton = { label: string; panel: CalendarPanelName; primary?: boolean };

const LEFT: HubButton[] = [
  { label: "Find games near you", panel: "search" },
  { label: "Map", panel: "map" },
  { label: "Month", panel: "month" },
];
const RIGHT: HubButton[] = [
  { label: "My Week", panel: "myweek" },
  { label: "Conventions", panel: "conventions" },
  { label: "Add an event", panel: "add", primary: true },
];

function HubButtons({ buttons }: { buttons: HubButton[]; side: "left" | "right" }) {
  return (
    <ul className="relative z-10 flex flex-col justify-center gap-2 sm:gap-3">
      {buttons.map((b) => (
        <li key={b.panel}>
          <button
            type="button"
            onClick={() => openCalendarPanel(b.panel)}
            aria-haspopup="dialog"
            className={`font-display flex min-h-14 w-full items-center justify-center border-2 bg-ink px-1.5 py-1.5 text-center text-[15px] leading-tight tracking-wider uppercase transition-colors sm:min-h-16 sm:px-4 sm:text-xl ${
              b.primary
                ? "border-pink bg-pink text-ink hover:border-paper hover:bg-paper"
                : "border-paper/60 text-paper hover:border-paper hover:bg-paper hover:text-ink"
            }`}
          >
            {b.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CalendarHub() {
  return (
    <nav aria-label="Calendar menu" className="mx-auto max-w-4xl">
      <h1 className="text-center leading-none">
        <span className="font-blackletter block text-5xl text-paper sm:text-7xl">CONington</span>
        <span className="font-display mt-1 block text-3xl tracking-[0.2em] text-pink uppercase sm:text-5xl">
          Gaming Calendar
        </span>
      </h1>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-2 sm:mt-6 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)] sm:gap-6">
        <HubButtons buttons={LEFT} side="left" />
        <div className="flex justify-center">
          {/* The art has wide empty margins, so it is scaled up to fill its column. */}
          <Image
            src="/logo-v2.png"
            alt="The CONington dragon knight"
            width={1000}
            height={1000}
            priority
            className="pointer-events-none h-auto w-full max-w-[300px] scale-[1.45] sm:scale-125"
          />
        </div>
        <HubButtons buttons={RIGHT} side="right" />
      </div>
      <button
        type="button"
        onClick={() => openCalendarPanel("quiz")}
        aria-haspopup="dialog"
        className="font-display relative z-10 mx-auto mt-5 flex min-h-14 w-full max-w-md items-center justify-center border-2 border-paper bg-paper px-4 text-xl tracking-widest text-ink uppercase hover:border-pink hover:bg-ink hover:text-paper sm:min-h-16 sm:text-2xl"
      >
        Find me a game
      </button>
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

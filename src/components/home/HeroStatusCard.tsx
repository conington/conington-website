"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FocusEvent, type KeyboardEvent } from "react";
import { daysToGoLabel, daysUntilConington, timeUntilNextDayCount } from "@/lib/con-countdown";

const UPDATES_HREF = "/the-conington-post#signup";
const ROTATE_MS = 5000;

const SLIDES = [
  { id: "funded", label: "Show the funded announcement" },
  { id: "guests", label: "Show special guests" },
  { id: "countdown", label: "Show the countdown" },
] as const;

type SlideIndex = 0 | 1 | 2;

/**
 * Harmless screenshot hook: `?hero-card=1|2|3` (or funded|guests|countdown)
 * holds that slide and does not rotate. Omitted on the normal page.
 */
function lockedSlide(search: string): SlideIndex | null {
  const value = new URLSearchParams(search).get("hero-card")?.trim().toLowerCase();
  if (value === "1" || value === "funded") return 0;
  if (value === "2" || value === "guests") return 1;
  if (value === "3" || value === "countdown") return 2;
  return null;
}

function subscribeLock(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function useLockedSlide(): SlideIndex | null {
  return useSyncExternalStore(subscribeLock, () => lockedSlide(window.location.search), () => null);
}

function subscribeReduced(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

function subscribeClock(onStoreChange: () => void) {
  let timer = 0;
  const schedule = () => {
    const wait = Math.min(timeUntilNextDayCount(Date.now()) + 50, 60_000);
    timer = window.setTimeout(() => {
      onStoreChange();
      schedule();
    }, Math.max(wait, 1000));
  };
  schedule();
  const onVisible = () => {
    if (document.visibilityState === "visible") onStoreChange();
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

function useDaysUntilConington(): number | null {
  return useSyncExternalStore(subscribeClock, () => daysUntilConington(), () => null);
}

function UpdatesLink() {
  return (
    <div className="ks-actions">
      <Link className="btn-ks" href={UPDATES_HREF}>
        GET UPDATES
      </Link>
    </div>
  );
}

export function HeroStatusCard() {
  const reduced = useReducedMotion();
  const lock = useLockedSlide();
  const days = useDaysUntilConington();
  const [index, setIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const pause = useRef({ hover: false, focus: false });
  const shown: SlideIndex = reduced ? 0 : (lock ?? (index as SlideIndex));
  const paused = hoverPaused || userPaused;

  useEffect(() => {
    if (reduced || lock !== null || paused) return;
    const id = window.setTimeout(() => {
      setIndex((current) => ((current + 1) % SLIDES.length) as SlideIndex);
    }, ROTATE_MS);
    return () => window.clearTimeout(id);
  }, [index, reduced, lock, paused]);

  function publishPause(next: { hover?: boolean; focus?: boolean }) {
    pause.current = { ...pause.current, ...next };
    const isPaused = pause.current.hover || pause.current.focus;
    setHoverPaused((current) => (current === isPaused ? current : isPaused));
  }

  function onCardFocus(event: FocusEvent<HTMLDivElement>) {
    const target = event.target;
    if (target instanceof Element && target.closest(".ks-play")) {
      publishPause({ focus: false });
      return;
    }
    publishPause({ focus: true });
  }

  function showSlide(next: SlideIndex) {
    if (lock !== null || reduced) return;
    setIndex(next);
  }

  function onDotsKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = ((shown + direction + SLIDES.length) % SLIDES.length) as SlideIndex;
    showSlide(next);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button");
    buttons[next]?.focus();
  }

  return (
    <div
      className="ks-flyer"
      data-hero-state={SLIDES[shown].id}
      data-motion={reduced ? "reduced" : "auto"}
      onMouseEnter={() => publishPause({ hover: true })}
      onMouseLeave={() => publishPause({ hover: false })}
      onFocus={onCardFocus}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) publishPause({ focus: false });
      }}
    >
      {shown === 0 ? (
        <p className="ks-stamp">
          <span className="ks-stamp-ring" aria-hidden="true" />
          <span className="ks-stamp-word">
            <span className="ks-stamp-brand">Kickstarter</span>
            <span className="ks-stamp-status">Funded</span>
          </span>
        </p>
      ) : null}

      <div
        className="ks-rotator"
        {...(reduced
          ? {}
          : {
              role: "region",
              "aria-roledescription": "carousel",
              "aria-label": "CONington 2027 updates",
            })}
      >
        <div
          className="ks-state"
          data-state="funded"
          role={reduced ? undefined : "group"}
          aria-roledescription={reduced ? undefined : "slide"}
          aria-label={reduced ? undefined : "1 of 3"}
          aria-hidden={shown === 0 ? undefined : true}
          inert={shown === 0 ? undefined : true}
        >
          <p className="eyebrow">CONINGTON 2027</p>
          <h2>THE CON IS ON.</h2>
          <p className="goal">NO TAKE&#8209;BACKS.</p>
          <p>
            Thank you, backers. Indie tables return to Covington,{" "}
            <span className="ks-dates">October 8&#8209;10, 2027</span>.
          </p>
          <UpdatesLink />
        </div>

        <div
          className="ks-state"
          data-state="guests"
          role={reduced ? undefined : "group"}
          aria-roledescription={reduced ? undefined : "slide"}
          aria-label={reduced ? undefined : "2 of 3"}
          aria-hidden={shown === 1 ? undefined : true}
          inert={shown === 1 ? undefined : true}
        >
          <p className="eyebrow">SPECIAL GUESTS</p>
          <h2>4 GUESTS LOCKED IN.</h2>
          <ul className="ks-redact">
            {["one", "two", "three", "four"].map((key) => (
              <li key={key}>
                <span className="ks-bar" aria-hidden="true" />
                <span className="ks-tag">CLASSIFIED</span>
              </li>
            ))}
          </ul>
          <p>Shush. Names coming soon. Get on the list.</p>
          <UpdatesLink />
        </div>

        <div
          className="ks-state"
          data-state="countdown"
          role={reduced ? undefined : "group"}
          aria-roledescription={reduced ? undefined : "slide"}
          aria-label={reduced ? undefined : "3 of 3"}
          aria-hidden={shown === 2 ? undefined : true}
          inert={shown === 2 ? undefined : true}
        >
          <div className="ks-count-block">
            <p className="eyebrow">COUNTDOWN</p>
            <div className="ks-score">
              <h2 className="ks-count ks-flip" aria-busy={days === null} aria-live="off">
                <span className="ks-num" aria-hidden={days === null ? true : undefined}>
                  {days === null ? "888" : days}
                </span>
              </h2>
              <p className="ks-togo">
                <span>{daysToGoLabel(days ?? 0) === "Day to go" ? "Day" : "Days"}</span>
                <span>to go</span>
              </p>
            </div>
            <p className="ks-tape">
              <span>CONington 2027</span>
              <span className="ks-dates">October 8&#8209;10, 2027</span>
              <span>Covington, KY</span>
            </p>
          </div>
          <UpdatesLink />
        </div>
      </div>

      {reduced ? null : (
        <div className="ks-controls">
          <div className="ks-dots" role="group" aria-label="Choose an update" onKeyDown={onDotsKeyDown}>
            {SLIDES.map((slide, slideIndex) => {
              const selected = shown === slideIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  className="ks-dot"
                  aria-label={slide.label}
                  aria-current={selected ? "true" : undefined}
                  onClick={() => showSlide(slideIndex as SlideIndex)}
                >
                  <span className="ks-dot-mark" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="ks-play"
            aria-pressed={userPaused}
            aria-label={userPaused ? "Play slideshow" : "Pause slideshow"}
            onClick={() => setUserPaused((current) => !current)}
          >
            {userPaused ? "Play" : "Pause"}
          </button>
        </div>
      )}
    </div>
  );
}

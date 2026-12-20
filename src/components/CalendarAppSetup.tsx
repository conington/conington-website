"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CALENDAR_APP } from "@/lib/gaming-calendar-app";

// Chrome/Android's install prompt event. Not in the DOM type library yet.
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const noopSubscribe = () => () => {};

// Chrome can fire its install prompt event before React has hydrated, and
// it never fires it again for that page load. Catch it as soon as this
// file loads and hold on to it.
let pendingInstallEvent: InstallPromptEvent | null = null;
const installListeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    pendingInstallEvent = e as InstallPromptEvent;
    installListeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    pendingInstallEvent = null;
    installListeners.forEach((l) => l());
  });
}
function subscribeInstall(onChange: () => void) {
  installListeners.add(onChange);
  return () => {
    installListeners.delete(onChange);
  };
}

// Registers the calendar's service worker (production only, so local dev
// never serves stale files), shows an offline notice, and offers an
// "Install the app" button where the browser supports one.
export function CalendarAppSetup() {
  const offline = useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false,
  );
  const showIosHint = useSyncExternalStore(
    noopSubscribe,
    () => !isStandalone() && isIos(),
    () => false,
  );
  const installEvent = useSyncExternalStore(
    subscribeInstall,
    () => pendingInstallEvent,
    () => null,
  );

  useEffect(() => {

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(CALENDAR_APP.serviceWorkerUrl, { scope: CALENDAR_APP.serviceWorkerScope })
        .then(() => navigator.serviceWorker.ready)
        .then((registration) => {
          const urls = performance
            .getEntriesByType("resource")
            .map((entry) => entry.name);
          registration.active?.postMessage({ type: "cache-calendar", urls });
        })
        .catch(() => {
          // No offline support in this browser; the page still works.
        });
    }

  }, []);

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    pendingInstallEvent = null;
    installListeners.forEach((l) => l());
  }

  if (!offline && !installEvent && !showIosHint) return null;

  return (
    <div className="mb-6 space-y-3">
      {offline && (
        <p
          role="status"
          className="border-2 border-pink px-4 py-3 font-mono text-xs leading-relaxed text-paper"
        >
          You&rsquo;re offline. This is the last saved copy of the calendar,
          so check with the host before you head out.
        </p>
      )}
      {installEvent && !offline && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={install}
            className="border-2 border-paper px-4 py-2 font-display text-sm tracking-wide text-paper uppercase transition-colors hover:border-pink hover:text-pink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
          >
            Install the app
          </button>
          <span className="font-mono text-xs text-paper/60">
            Puts the calendar on your home screen. Works offline.
          </span>
        </div>
      )}
      {showIosHint && !installEvent && !offline && (
        <p className="font-mono text-xs leading-relaxed text-paper/60">
          Want this on your home screen? In Safari, tap Share, then Add to
          Home Screen.
        </p>
      )}
    </div>
  );
}

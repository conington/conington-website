"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { CalendarPanel } from "@/components/CalendarPanel";
import { useCalendarPanel } from "@/lib/calendar-panels";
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

function isAndroid(): boolean {
  return /android/i.test(navigator.userAgent);
}

function isMacSafari(): boolean {
  const ua = navigator.userAgent;
  return /macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg|firefox/i.test(ua);
}

type Platform = "ios" | "android" | "mac-safari" | "desktop";

function platform(): Platform {
  if (isIos()) return "ios";
  if (isAndroid()) return "android";
  if (isMacSafari()) return "mac-safari";
  return "desktop";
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
// "Get the app": a button on the main screen that opens install steps for
// this phone or computer, or the browser's own install prompt where it has one.
const APP_PANELS = ["app"] as const;

export function CalendarAppSetup() {
  const offline = useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false,
  );
  // Already opened as the installed app: nothing to install.
  const installed = useSyncExternalStore(
    noopSubscribe,
    () => isStandalone(),
    () => false,
  );
  const device = useSyncExternalStore<Platform | null>(
    noopSubscribe,
    () => platform(),
    () => null,
  );
  const installEvent = useSyncExternalStore(
    subscribeInstall,
    () => pendingInstallEvent,
    () => null,
  );
  const [panel, setPanel] = useCalendarPanel(APP_PANELS);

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
    setPanel(null);
  }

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
      {!installed && (
        <button
          type="button"
          onClick={() => setPanel("app")}
          aria-haspopup="dialog"
          className="flex min-h-14 w-full items-center justify-between gap-3 border-2 border-paper/40 px-4 py-2 text-left text-paper hover:border-paper sm:px-6"
        >
          <span className="min-w-0">
            <span className="font-display block text-lg leading-tight tracking-widest uppercase sm:text-xl">
              Get the app
            </span>
            <span className="block text-xs text-paper/70 sm:text-sm">
              On your phone or computer. Free, works offline.
            </span>
          </span>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
        </button>
      )}
      <CalendarPanel open={panel === "app"} title="Get the app" onClose={() => setPanel(null)}>
        <p className="mb-4 text-sm text-paper/80">
          The calendar works like an app: its own icon, full screen, and the last saved copy opens with no signal.
          No store, no sign-up, nothing to pay.
        </p>
        {installEvent ? (
          <button
            type="button"
            onClick={install}
            className="font-display min-h-12 w-full border-2 border-pink bg-pink px-4 text-lg tracking-widest text-ink uppercase hover:border-paper hover:bg-paper"
          >
            Install the app
          </button>
        ) : (
          <InstallSteps device={device} />
        )}
      </CalendarPanel>
    </div>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="list-decimal space-y-2 pl-6 text-base text-paper marker:font-display marker:text-pink">{children}</ol>;
}

function InstallSteps({ device }: { device: Platform | null }) {
  if (device === "ios")
    return (
      <Steps>
        <li>Open this page in Safari.</li>
        <li>
          Tap the Share button (the square with an arrow pointing up). On iPhone it&rsquo;s at the bottom; on iPad,
          at the top.
        </li>
        <li>Scroll down and tap Add to Home Screen, then Add.</li>
      </Steps>
    );
  if (device === "android")
    return (
      <Steps>
        <li>Open this page in Chrome.</li>
        <li>Tap the menu (three dots, top right).</li>
        <li>Tap Install app or Add to Home screen, then Install.</li>
      </Steps>
    );
  if (device === "mac-safari")
    return (
      <Steps>
        <li>In Safari, open the File menu.</li>
        <li>Choose Add to Dock, then Add.</li>
      </Steps>
    );
  return (
    <Steps>
      <li>Open this page in Chrome or Edge.</li>
      <li>Click the install icon at the right end of the address bar (a small screen with an arrow).</li>
      <li>
        No icon? Open the browser menu and choose Install CONington Gaming Calendar, or in Chrome: Cast, save and
        share, then Install page as app.
      </li>
    </Steps>
  );
}

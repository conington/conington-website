"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { BoardView } from "@/lib/winter-board/logic";
import { FAST_POLL_MS, getJson, isNewer, isSameVersion, POLL_MS } from "./client";

/** Poll faster while a round is open or a snowball is flying, so picks and DUCK! show up quickly. */
function pollDelay(view: BoardView | null, host = false): number {
  // The big screen has to see joins and lock-ins quickly, even in the lobby (and even if the
  // main thread is falling back because a worker could not start).
  if (host) return 400;
  if (!view) return POLL_MS;
  const racing = view.phase === "roll" || view.phase === "pick" || view.phase === "show" || view.phase === "elf";
  const busy = racing || view.phase === "lobby" || view.throws.some((t) => !t.settled && !t.ducked);
  return busy ? FAST_POLL_MS : POLL_MS;
}

/**
 * Polls the board. Newer boards always win (a Reset room is newer than anything before it).
 * The big screen passes `host`: its polls are the ones that settle the round timers.
 */
export function useBoard(playerId: string | null, enabled = true, host = false) {
  const [view, setView] = useState<BoardView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<BoardView | null>(null);

  const apply = useCallback((next: BoardView, force = false) => {
    setView((current) => {
      const chosen = force || !current || isNewer(current, next) || isSameVersion(current, next) ? next : current;
      latest.current = chosen;
      return chosen;
    });
    // A failed click (or a reachability blip) clears on the next successful board.
    // Join errors live on the join form so a later poll cannot wipe "That name's taken."
    setError(null);
  }, []);

  const url = `/api/winter-board/state${playerId ? `?p=${encodeURIComponent(playerId)}` : host ? "?h=1" : ""}`;

  /** Fetches the board right now (after a "that round is over" answer, say). */
  const refresh = useCallback(async () => {
    const next = await getJson<BoardView>(url);
    apply(next);
    return next;
  }, [url, apply]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    let running = false;
    let worker: Worker | null = null;
    let workerUrl: string | null = null;
    const tick = async () => {
      window.clearTimeout(timer);
      if (running) return;
      running = true;
      try {
        const next = await getJson<BoardView>(url);
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Can't reach the board.");
      } finally {
        running = false;
        if (!cancelled) {
          const view = latest.current;
          const delay = pollDelay(view, host);
          // Players' phones back off in the background. The big screen also keeps a worker
          // (below) so a covered or unfocused tab still settles the round timer. Main-thread
          // timeouts stay armed as a fallback (a blob worker must use an absolute URL or
          // fetch goes nowhere).
          let wait = document.hidden && !host ? delay * 3 : delay;
          if (view?.phase === "pick" && view.roundEndsAt != null) {
            wait = Math.max(40, Math.min(wait, view.roundEndsAt - (view.now ?? Date.now()) + 40));
          } else if (view?.phase === "show" && view.showUntil != null) {
            wait = Math.max(40, Math.min(wait, view.showUntil - (view.now ?? Date.now()) + 40));
          } else if (view?.phase === "elf" && view.elf) {
            const at = view.elf.target ? view.elf.endsAt : view.elf.voteEndsAt;
            wait = Math.max(40, Math.min(wait, at - (view.now ?? Date.now()) + 40));
          }
          timer = window.setTimeout(tick, wait);
        }
      }
    };
    void tick();
    // The big screen's polls are the ones that settle deadlines (?h=1). Browsers throttle
    // setTimeout on a background or unfocused tab (a Webex window, a player screen on top),
    // so a round with nobody locked in sat still until the host clicked Go now. A worker
    // keeps that heartbeat going for as long as the host page is open, clicks or not.
    if (host && typeof Worker !== "undefined") {
      // Resolve against the page: a blob worker's base URL is blob:, so a relative
      // "/api/..." fetch would never hit the board and the timer would sit still.
      const abs = new URL(url, window.location.origin).href;
      const src = `const u = ${JSON.stringify(abs)};
let stop = false;
const loop = () => {
  if (stop) return;
  fetch(u, { cache: "no-store" })
    .then((r) => r.json())
    .then((data) => { if (!stop) postMessage({ ok: true, data }); })
    .catch((err) => { if (!stop) postMessage({ ok: false, error: String(err && err.message || err) }); })
    .finally(() => { if (!stop) setTimeout(loop, 400); });
};
loop();
onmessage = (e) => { if (e.data === "stop") stop = true; };`;
      workerUrl = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      try {
        worker = new Worker(workerUrl);
        worker.onmessage = (event: MessageEvent<{ ok: boolean; data?: BoardView; error?: string }>) => {
          if (cancelled) return;
          if (event.data?.ok && event.data.data) apply(event.data.data);
          else if (event.data?.error) setError(event.data.error);
        };
      } catch {
        worker = null;
      }
    }
    const wake = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      worker?.postMessage("stop");
      worker?.terminate();
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
    };
  }, [url, enabled, apply, host]);

  return { view, error, setError, apply, refresh };
}

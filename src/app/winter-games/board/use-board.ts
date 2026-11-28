"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { BoardView } from "@/lib/winter-board/logic";
import { FAST_POLL_MS, getJson, isNewer, POLL_MS } from "./client";

/** Poll faster while a round is open or a snowball is flying, so picks and DUCK! show up quickly. */
function pollDelay(view: BoardView | null): number {
  if (!view) return POLL_MS;
  const busy = view.phase === "pick" || view.throws.some((t) => !t.settled && !t.ducked);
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

  const apply = useCallback((next: BoardView) => {
    setView((current) => {
      const chosen = isNewer(current, next) ? next : current;
      latest.current = chosen;
      return chosen;
    });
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
          const delay = pollDelay(latest.current);
          // The big screen never slows down when it's covered (screen sharing, another window on top):
          // its racer list must keep up. Players' phones back off in the background.
          timer = window.setTimeout(tick, document.hidden && !host ? delay * 3 : delay);
        }
      }
    };
    void tick();
    // Coming back to the tab or the network: look right away instead of waiting for the next timer.
    const wake = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
    };
  }, [url, enabled, apply, host]);

  return { view, error, setError, apply, refresh };
}

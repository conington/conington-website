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
    const tick = async () => {
      try {
        const next = await getJson<BoardView>(url);
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Can't reach the board.");
      } finally {
        if (!cancelled) {
          const delay = pollDelay(latest.current);
          timer = window.setTimeout(tick, document.hidden ? delay * 3 : delay);
        }
      }
    };
    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [url, enabled, apply]);

  return { view, error, setError, apply, refresh };
}

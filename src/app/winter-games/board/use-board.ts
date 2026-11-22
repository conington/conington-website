"use client";

import { useCallback, useEffect, useState } from "react";

import type { BoardView } from "@/lib/winter-board/logic";
import { getJson, POLL_MS } from "./client";

/** Polls the board about once a second. Newer revisions always win. */
export function useBoard(playerId: string | null, enabled = true) {
  const [view, setView] = useState<BoardView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((next: BoardView) => {
    setView((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    const tick = async () => {
      try {
        const query = playerId ? `?p=${encodeURIComponent(playerId)}` : "";
        const next = await getJson<BoardView>(`/api/winter-board/state${query}`);
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Can't reach the board.");
      } finally {
        if (!cancelled) timer = window.setTimeout(tick, document.hidden ? POLL_MS * 3 : POLL_MS);
      }
    };
    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [playerId, enabled, apply]);

  return { view, error, setError, apply };
}

"use client";

import { useCallback, useEffect, useState } from "react";

import type { PlayGame, PlayState } from "@/lib/winter-play/play";

import { winterHostHeaders } from "./host-code";

// About 2s keeps Redis reads low. The games keep their own faster polls.
export const PLAY_POLL_MS = 2000;

async function readJson<T>(response: Response): Promise<T> {
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : "Something went wrong. Try again.";
    throw new Error(message);
  }
  return data as T;
}

/** Which game the one player link shows. Polls about every 2 seconds; newer revisions win. */
export function usePlay() {
  const [play, setPlay] = useState<PlayState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((next: PlayState) => {
    setPlay((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const tick = async () => {
      try {
        const next = await readJson<PlayState>(await fetch("/api/winter-play", { cache: "no-store" }));
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Can't reach the game.");
      } finally {
        if (!cancelled) timer = window.setTimeout(tick, document.hidden ? PLAY_POLL_MS * 3 : PLAY_POLL_MS);
      }
    };
    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [apply]);

  const switchTo = useCallback(
    async (active: PlayGame) => {
      const response = await fetch("/api/winter-play", {
        method: "POST",
        cache: "no-store",
        headers: { "content-type": "application/json", ...winterHostHeaders() },
        body: JSON.stringify({ active }),
      });
      apply(await readJson<PlayState>(response));
    },
    [apply],
  );

  return { play, error, setError, switchTo };
}

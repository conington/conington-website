"use client";

import { useEffect, useRef, useState } from "react";

import type { BoardView } from "@/lib/winter-board/logic";

/**
 * The server's clock, ticking locally between polls. Animations and timers run from this
 * so every screen plays the same moment at the same time.
 */
export function useServerNow(view: BoardView | null, everyMs = 100): number {
  const anchor = useRef<{ server: number; local: number }>({ server: 0, local: 0 });
  const [now, setNow] = useState(0);
  const serverNow = view?.now ?? 0;
  useEffect(() => {
    if (!serverNow) return;
    anchor.current = { server: serverNow, local: Date.now() };
  }, [serverNow]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const a = anchor.current;
      if (a.server) setNow(a.server + (Date.now() - a.local));
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return Math.max(now, serverNow);
}

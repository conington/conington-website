"use client";

import { useEffect, useRef, useState } from "react";

import { HOP_MS, MOVE_MS, type BoardView } from "@/lib/winter-board/logic";

/** True while something on screen is in motion (a sleigh gliding, a snowball in the air). */
function inMotion(view: BoardView | null, now: number): boolean {
  if (!view) return false;
  const r = view.result;
  if (r && now >= r.at - 50 && now < r.at + MOVE_MS + 250) return true;
  if ((view.spots ?? []).some((s) => !!s.moves && now >= s.at - 50 && now < s.at + HOP_MS + 100)) return true;
  return view.throws.some((t) => now >= t.at - 50 && now < t.until + 700);
}

/**
 * The server's clock, ticking locally between polls. Animations and timers run from this
 * so every screen plays the same moment at the same time. It ticks every animation frame while
 * sleighs glide or a snowball flies (so they move smoothly along the road), and every
 * `everyMs` otherwise.
 */
export function useServerNow(view: BoardView | null, everyMs = 100): number {
  const anchor = useRef<{ server: number; local: number }>({ server: 0, local: 0 });
  const viewRef = useRef<BoardView | null>(view);
  const [now, setNow] = useState(0);
  const serverNow = view?.now ?? 0;
  useEffect(() => {
    viewRef.current = view;
    if (!serverNow) return;
    anchor.current = { server: serverNow, local: Date.now() };
  }, [view, serverNow]);
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const loop = () => {
      frame = window.requestAnimationFrame(loop);
      const a = anchor.current;
      if (!a.server) return;
      const t = a.server + (Date.now() - a.local);
      if (inMotion(viewRef.current, t) || t - last >= everyMs) {
        last = t;
        setNow(t);
      }
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [everyMs]);
  return Math.max(now, serverNow);
}

"use client";

import { useEffect, useState } from "react";

/** Below this rolling average the screen drops the twinkly extras (lights, falling snow, sky sway). */
export const LOW_FPS = 45;
const WINDOW_MS = 2000;

/**
 * Watches the frame rate. If the rolling average over 2 seconds falls below 45 fps twice in a row,
 * returns true for the rest of the visit (switching back and forth would look worse than either).
 */
export function useLowFx(): boolean {
  const [low, setLow] = useState(false);
  useEffect(() => {
    if (low) return;
    let frame = 0;
    let start = 0;
    let frames = 0;
    let slow = 0;
    const loop = (t: number) => {
      frame = window.requestAnimationFrame(loop);
      if (document.hidden) {
        start = 0;
        return;
      }
      if (!start) {
        start = t;
        frames = 0;
        return;
      }
      frames += 1;
      if (t - start >= WINDOW_MS) {
        const fps = (frames * 1000) / (t - start);
        slow = fps < LOW_FPS ? slow + 1 : 0;
        start = t;
        frames = 0;
        if (slow >= 2) setLow(true);
      }
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [low]);
  return low;
}

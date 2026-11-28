"use client";

import { useEffect, useState } from "react";

/** How long a card or banner stays on screen after it should go, so CSS can fade it out. */
export const EXIT_MS = 200;

/**
 * Keeps the last value for EXIT_MS after it becomes null, with `leaving` set so the card can
 * fade out instead of vanishing (or lingering at half opacity). `key` identifies the open card
 * so a new card replaces the old one cleanly.
 */
export function useLeaving<T>(value: T | null, key: string | null): { value: T | null; leaving: boolean } {
  const [packed, setPacked] = useState<{ key: string; value: T } | null>(null);
  if (key != null && value != null && packed?.key !== key) {
    setPacked({ key, value });
  }
  const leaving = key == null && packed != null;
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setPacked(null), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [leaving]);
  if (key != null) return { value, leaving: false };
  if (packed == null) return { value: null, leaving: false };
  return { value: packed.value, leaving: true };
}

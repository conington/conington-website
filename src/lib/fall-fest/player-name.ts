import { useSyncExternalStore } from "react";

/** One display name for every Fall Fest game in this browser. Not an account. */
export const FALL_FEST_NAME_KEY = "fallfest:name";

const NAME_EVENT = "fallfest-name";

const MAX_NAME_LENGTH = 20;

let memoryName = "";

export function normalizeFallFestName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

export function readFallFestName(): string {
  if (typeof window === "undefined") return "";
  try {
    const stored = localStorage.getItem(FALL_FEST_NAME_KEY);
    if (stored != null) {
      memoryName = normalizeFallFestName(stored);
      return memoryName;
    }
  } catch {
    // Private browsing can reject storage. Keep the in-tab name.
  }
  return memoryName;
}

export function writeFallFestName(raw: string): string {
  const name = normalizeFallFestName(raw);
  if (!name) return name;
  memoryName = name;
  if (typeof window === "undefined") return name;
  try {
    localStorage.setItem(FALL_FEST_NAME_KEY, name);
  } catch {
    // The tab still remembers the name for this visit.
  }
  window.dispatchEvent(new Event(NAME_EVENT));
  return name;
}

export function clearFallFestName(): void {
  memoryName = "";
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(FALL_FEST_NAME_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event(NAME_EVENT));
}

function subscribeFallFestName(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(NAME_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(NAME_EVENT, onChange);
  };
}

export function useFallFestName(): string {
  return useSyncExternalStore(subscribeFallFestName, readFallFestName, () => "");
}

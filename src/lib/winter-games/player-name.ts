import { useSyncExternalStore } from "react";

/** One display name for every Winter Games game in this browser. Not an account. */
export const WINTER_NAME_KEY = "winter-games:name";

const NAME_EVENT = "winter-games-name";

const MAX_NAME_LENGTH = 20;

let memoryName = "";

export function normalizeWinterName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

export function readWinterName(): string {
  if (typeof window === "undefined") return "";
  try {
    const stored = localStorage.getItem(WINTER_NAME_KEY);
    if (stored != null) {
      memoryName = normalizeWinterName(stored);
      return memoryName;
    }
  } catch {
    // Private browsing can reject storage. Keep the in-tab name.
  }
  return memoryName;
}

export function writeWinterName(raw: string): string {
  const name = normalizeWinterName(raw);
  if (!name) return name;
  memoryName = name;
  if (typeof window === "undefined") return name;
  try {
    localStorage.setItem(WINTER_NAME_KEY, name);
  } catch {
    // The tab still remembers the name for this visit.
  }
  window.dispatchEvent(new Event(NAME_EVENT));
  return name;
}

export function clearWinterName(): void {
  memoryName = "";
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(WINTER_NAME_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event(NAME_EVENT));
}

function subscribeWinterName(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(NAME_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(NAME_EVENT, onChange);
  };
}

export function useWinterName(): string {
  return useSyncExternalStore(subscribeWinterName, readWinterName, () => "");
}

/** The board tree this browser picked last time, so a rejoin keeps the same piece. */
export const WINTER_TREE_KEY = "winter-games:tree";

export function readWinterTree(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(WINTER_TREE_KEY);
  } catch {
    return null;
  }
}

export function writeWinterTree(tree: string): void {
  if (typeof window === "undefined" || !tree) return;
  try {
    localStorage.setItem(WINTER_TREE_KEY, tree);
  } catch {
    // Not saved. The next join just preselects a free tree.
  }
}

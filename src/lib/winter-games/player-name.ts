import { useSyncExternalStore } from "react";

/** One display name for every Winter Games game in this tab. Not an account. */
export const WINTER_NAME_KEY = "winter-games:name";

const NAME_EVENT = "winter-games-name";

const MAX_NAME_LENGTH = 20;

let memoryName = "";
let migratedName = false;
let migratedTree = false;

export function normalizeWinterName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

/**
 * Name and sleigh are per tab (sessionStorage) so two /play tabs in the same browser
 * can wait as two people. They used to live in localStorage, and the name hook listened
 * for `storage`, so typing Bravo in tab 2 overwrote Alpha in tab 1; when the board opened
 * both tabs joined as Bravo, and Alpha was stuck on a 409 with no message.
 * A one-time move from the old keys keeps a single-tab player signed in after this change.
 */
function migrateFromLocal(key: string, already: boolean, mark: () => void): void {
  if (already) return;
  mark();
  if (typeof window === "undefined") return;
  try {
    if (sessionStorage.getItem(key)) {
      localStorage.removeItem(key);
      return;
    }
    const inherited = localStorage.getItem(key);
    if (!inherited) return;
    sessionStorage.setItem(key, inherited);
    localStorage.removeItem(key);
  } catch {
    // Private windows can refuse storage; memory still works for this tab.
  }
}

function migrateNameFromLocal() {
  migrateFromLocal(WINTER_NAME_KEY, migratedName, () => {
    migratedName = true;
  });
}

function migrateTreeFromLocal() {
  migrateFromLocal(WINTER_TREE_KEY, migratedTree, () => {
    migratedTree = true;
  });
}

export function readWinterName(): string {
  if (typeof window === "undefined") return memoryName;
  migrateNameFromLocal();
  try {
    const stored = sessionStorage.getItem(WINTER_NAME_KEY);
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
  migrateNameFromLocal();
  if (typeof window === "undefined") return name;
  try {
    sessionStorage.setItem(WINTER_NAME_KEY, name);
    localStorage.removeItem(WINTER_NAME_KEY);
  } catch {
    // The tab still remembers the name for this visit.
  }
  window.dispatchEvent(new Event(NAME_EVENT));
  return name;
}

export function clearWinterName(): void {
  memoryName = "";
  migratedName = true;
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(WINTER_NAME_KEY);
    localStorage.removeItem(WINTER_NAME_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event(NAME_EVENT));
}

function subscribeWinterName(onChange: () => void) {
  // Same-tab writes only. Do not listen for `storage`: that was how a second tab
  // in this browser overwrote this tab's waiting-room name.
  window.addEventListener(NAME_EVENT, onChange);
  return () => window.removeEventListener(NAME_EVENT, onChange);
}

export function useWinterName(): string {
  return useSyncExternalStore(subscribeWinterName, readWinterName, () => "");
}

/** The board tree this tab picked last time, so a rejoin in this tab keeps the same piece. */
export const WINTER_TREE_KEY = "winter-games:tree";

export function readWinterTree(): string | null {
  if (typeof window === "undefined") return null;
  migrateTreeFromLocal();
  try {
    return sessionStorage.getItem(WINTER_TREE_KEY);
  } catch {
    return null;
  }
}

export function writeWinterTree(tree: string): void {
  if (typeof window === "undefined" || !tree) return;
  migrateTreeFromLocal();
  try {
    sessionStorage.setItem(WINTER_TREE_KEY, tree);
    localStorage.removeItem(WINTER_TREE_KEY);
  } catch {
    // Not saved. The next join just preselects a free tree.
  }
}

/** Test-only: forget the one-time migrate flags (each simulated tab starts clean). */
export function resetWinterStorageMigrationForTests() {
  migratedName = false;
  migratedTree = false;
  memoryName = "";
}

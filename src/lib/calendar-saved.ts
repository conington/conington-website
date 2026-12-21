"use client";

import { useSyncExternalStore } from "react";

// Saved listings and followed stores/groups, kept only on this device in
// localStorage. No account and nothing sent to a server.
const EMPTY: string[] = [];

function deviceList(storageKey: string) {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; ids: string[] } = { raw: null, ids: EMPTY };

  function read(): string[] {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      return EMPTY;
    }
    if (raw === cache.raw) return cache.ids;
    let ids: string[] = EMPTY;
    try {
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) ids = parsed.filter((v): v is string => typeof v === "string");
    } catch {
      ids = EMPTY;
    }
    cache = { raw, ids };
    return ids;
  }

  function write(ids: string[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(ids));
    } catch {
      // Private mode or storage full: it just won't stick.
    }
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  return function useDeviceList() {
    const ids = useSyncExternalStore(subscribe, read, () => EMPTY);
    const toggle = (id: string) => {
      const current = read();
      write(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
    };
    return { ids, has: (id: string) => ids.includes(id), toggle };
  };
}

const useSaved = deviceList("conington-calendar-saved");
const useFollowed = deviceList("conington-calendar-following");

export function useSavedListings() {
  const { ids, has, toggle } = useSaved();
  return { ids, isSaved: has, toggle };
}

/** Followed stores and groups, by host key (src/lib/listing-host.ts). */
export function useFollowedHosts() {
  const { ids, has, toggle } = useFollowed();
  return { keys: ids, isFollowing: has, toggle };
}

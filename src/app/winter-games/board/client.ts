"use client";

import { useSyncExternalStore } from "react";

/** Polls every 800 ms, and every 500 ms while a round is open or a snowball is in the air. */
export const POLL_MS = 800;
export const FAST_POLL_MS = 500;
const PLAYER_KEY = "winter-board-player:v1";
const EPOCH_KEY = "winter-board-room:v1";
const EVENT = "winter-board-player";

let memoryId: string | null = null;
let migratedId = false;

/**
 * The player id is per tab (sessionStorage) so two /play tabs in the same browser stay two
 * racers. It used to live in localStorage, and every tab listened for `storage`, so a second
 * tab's join overwrote the first tab's id, kicked that tab back to the join form, and made
 * the host look like only the new racer was in. Reload in the same tab still works: sessionStorage
 * survives a refresh. A one-time move from the old localStorage key keeps a single-tab racer
 * signed in after this change; we remove the shared key so a new tab cannot inherit it.
 */
function migratePlayerIdFromLocal() {
  if (migratedId) return;
  migratedId = true;
  try {
    if (sessionStorage.getItem(PLAYER_KEY)) return;
    const inherited = localStorage.getItem(PLAYER_KEY);
    if (!inherited) return;
    sessionStorage.setItem(PLAYER_KEY, inherited);
    localStorage.removeItem(PLAYER_KEY);
  } catch {
    // Private windows can refuse storage; memoryId still works for this tab.
  }
}

export function readPlayerId(): string | null {
  migratePlayerIdFromLocal();
  try {
    return sessionStorage.getItem(PLAYER_KEY) ?? memoryId;
  } catch {
    return memoryId;
  }
}

export function writePlayerId(id: string | null) {
  memoryId = id;
  migratePlayerIdFromLocal();
  try {
    if (id) sessionStorage.setItem(PLAYER_KEY, id);
    else sessionStorage.removeItem(PLAYER_KEY);
    localStorage.removeItem(PLAYER_KEY);
  } catch {
    // This tab still remembers the id.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Test-only: forget the one-time migrate flag (each simulated tab starts clean). */
export function resetPlayerIdMigrationForTests() {
  migratedId = false;
  memoryId = null;
}

/** The room this browser last joined. After a Reset room, old screens see a different room and don't rejoin on their own. */
export function readJoinedEpoch(): number | null {
  try {
    const raw = localStorage.getItem(EPOCH_KEY);
    return raw == null ? null : Number(raw);
  } catch {
    return null;
  }
}

export function writeJoinedEpoch(epoch: number) {
  try {
    localStorage.setItem(EPOCH_KEY, String(epoch));
  } catch {
    // Only matters for the next page load.
  }
}

/**
 * True when `next` is the same or a newer board than `current` (a Reset room starts a newer room).
 * Epochs and revisions are compared as numbers (a Redis round-trip can stringify them).
 *
 * After "Clear everyone" the host is already at 0 racers. A poll that invents a slightly
 * newer empty epoch (from the clock) must not replace that marker: later joins live on the
 * real room's epoch and would otherwise be ignored until a reload.
 *
 * A fuller roster wins over a later invented solo snapshot, so a player who briefly saw only
 * themselves still picks up the true field size. A stale pre-clear roster does not come back
 * after a newer empty room (the host already cleared).
 */
export function isNewer(
  current: { epoch?: number; revision: number; players?: readonly unknown[] } | null,
  next: { epoch?: number; revision: number; players?: readonly unknown[] },
): boolean {
  if (!current) return true;
  const a = Number(current.epoch ?? 0);
  const b = Number(next.epoch ?? 0);
  const cr = Number(current.revision);
  const nr = Number(next.revision);
  const c = current.players?.length ?? 0;
  const n = next.players?.length ?? 0;
  if (b !== a) {
    if (n > c) {
      if (c === 0 && b < a) return false;
      return true;
    }
    // Empty-to-empty: keep the marker the screen already has so a later invented
    // empty epoch cannot hide joins on the real room.
    if (b > a && n === 0 && c === 0) return false;
    if (b > a && n > 0 && n < c) return false;
    return b > a;
  }
  return nr >= cr;
}

function subscribe(onChange: () => void) {
  // Same-tab writes only. Do not listen for `storage`: that was how a second tab in this
  // browser stole this tab's player id and kicked it back to the join form.
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

export function usePlayerId(): string | null {
  return useSyncExternalStore(subscribe, readPlayerId, () => null);
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export class RequestError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(message: string, status: number, code: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function read<T>(response: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : "Something went wrong. Try again.";
    const code = data && typeof data === "object" && typeof (data as { code?: unknown }).code === "string" ? (data as { code: string }).code : null;
    throw new RequestError(message, response.status, code);
  }
  return data as T;
}

export async function getJson<T>(url: string): Promise<T> {
  return read<T>(await fetch(url, { cache: "no-store" }));
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    // No answer at all (wifi blip): status 0, so callers can retry.
    throw new RequestError("Can't reach the board. Trying again…", 0);
  }
  return read<T>(response);
}

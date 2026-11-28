"use client";

import { useSyncExternalStore } from "react";

/** Polls every 800 ms, and every 500 ms while a round is open or a snowball is in the air. */
export const POLL_MS = 800;
export const FAST_POLL_MS = 500;
const PLAYER_KEY = "winter-board-player:v1";
const EPOCH_KEY = "winter-board-room:v1";
const EVENT = "winter-board-player";

let memoryId: string | null = null;

export function readPlayerId(): string | null {
  try {
    return localStorage.getItem(PLAYER_KEY) ?? memoryId;
  } catch {
    return memoryId;
  }
}

export function writePlayerId(id: string | null) {
  memoryId = id;
  try {
    if (id) localStorage.setItem(PLAYER_KEY, id);
    else localStorage.removeItem(PLAYER_KEY);
  } catch {
    // This tab still remembers the id.
  }
  window.dispatchEvent(new Event(EVENT));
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

/** True when `next` is the same or a newer board than `current` (a Reset room starts a newer room). */
export function isNewer(current: { epoch?: number; revision: number } | null, next: { epoch?: number; revision: number }): boolean {
  if (!current) return true;
  const a = current.epoch ?? 0;
  const b = next.epoch ?? 0;
  if (b !== a) return b > a;
  return next.revision >= current.revision;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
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

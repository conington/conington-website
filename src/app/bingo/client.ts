"use client";

import { useMemo, useSyncExternalStore } from "react";

import { PLAYER_STORAGE_KEY, SEAT_STORAGE_KEY } from "@/lib/bingo/constants";
import type { PlayerCell, PlayerView } from "@/lib/bingo/view-types";
import { HOST_CODE_HEADER, HOST_STORAGE_KEY } from "@/lib/fall-fest/constants";

export { HOST_CODE_HEADER };

let memoryPlayerId: string | null = null;
let memoryHostCode: string | null = null;

export type SeatCache = {
  v: 1;
  playerId: string;
  name: string;
  cells: PlayerCell[];
  lineReady: boolean;
  bingoLine: string | null;
};

function emptySubscribe() {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

function subscribePlayer(onChange: () => void) {
  window.addEventListener("bingo-player", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("bingo-player", onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function readStoredPlayerId(): string | null {
  if (memoryPlayerId) return memoryPlayerId;
  try {
    return localStorage.getItem(PLAYER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeStoredPlayerId(id: string) {
  memoryPlayerId = id;
  try {
    localStorage.setItem(PLAYER_STORAGE_KEY, id);
  } catch {
    // Private browsing can reject storage. The tab still remembers the id.
  }
  window.dispatchEvent(new Event("bingo-player"));
}

function subscribeSeat(onChange: () => void) {
  window.addEventListener("bingo-seat", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("bingo-seat", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readSeatRaw(): string | null {
  try {
    return localStorage.getItem(SEAT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseSeat(raw: string | null): SeatCache | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SeatCache>;
    if (value.v !== 1 || typeof value.playerId !== "string" || typeof value.name !== "string") return null;
    if (!Array.isArray(value.cells) || value.cells.length !== 25) return null;
    const cells = value.cells.map((cell, index) => {
      const entry = cell as Partial<PlayerCell>;
      const free = entry.free === true;
      return {
        index,
        word: free ? null : typeof entry.word === "string" ? entry.word : null,
        free,
        marked: free || entry.marked === true,
      };
    });
    if (cells.some((cell, index) => (cell.free ? index !== 12 : !cell.word))) return null;
    return {
      v: 1,
      playerId: value.playerId,
      name: value.name,
      cells,
      lineReady: value.lineReady === true,
      bingoLine: typeof value.bingoLine === "string" ? value.bingoLine : null,
    };
  } catch {
    return null;
  }
}

export function writeSeatCache(view: PlayerView, playerId: string) {
  if (!view.you) return;
  const cache: SeatCache = {
    v: 1,
    playerId,
    name: view.you.name,
    cells: view.you.cells,
    lineReady: view.you.lineReady,
    bingoLine: view.you.bingo?.line ?? null,
  };
  try {
    localStorage.setItem(SEAT_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // The server still has the card. The cache is only a faster second copy.
  }
  window.dispatchEvent(new Event("bingo-seat"));
}

export function clearSeatCache() {
  try {
    localStorage.removeItem(SEAT_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event("bingo-seat"));
}

export function useSeatCache(): SeatCache | null {
  const raw = useSyncExternalStore(subscribeSeat, readSeatRaw, () => null);
  return useMemo(() => parseSeat(raw), [raw]);
}

export function usePlayerId(): string | null {
  return useSyncExternalStore(subscribePlayer, readStoredPlayerId, () => null);
}

function subscribeHost(onChange: () => void) {
  window.addEventListener("bingo-host", onChange);
  return () => window.removeEventListener("bingo-host", onChange);
}

export function readStoredHostCode(): string | null {
  if (memoryHostCode) return memoryHostCode;
  try {
    return sessionStorage.getItem(HOST_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeStoredHostCode(code: string) {
  memoryHostCode = code;
  try {
    sessionStorage.setItem(HOST_STORAGE_KEY, code);
  } catch {
    // The code still lives in this tab's memory for the session.
  }
  window.dispatchEvent(new Event("bingo-host"));
}

export function clearStoredHostCode() {
  memoryHostCode = null;
  try {
    sessionStorage.removeItem(HOST_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event("bingo-host"));
}

export function useHostCode(): string | null {
  return useSyncExternalStore(subscribeHost, readStoredHostCode, () => null);
}

export function cacheToView(cache: SeatCache): PlayerView {
  return {
    revision: -1,
    playerCount: 0,
    you: {
      name: cache.name,
      cells: cache.cells,
      lineReady: cache.lineReady,
      bingo: cache.bingoLine ? { at: 0, line: cache.bingoLine } : null,
    },
  };
}

export class RequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RequestError";
    this.status = status;
  }
}

export async function postJson<T>(url: string, body: unknown, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return readJson<T>(response);
}

export async function getJson<T>(url: string, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(url, { cache: "no-store", headers });
  return readJson<T>(response);
}

async function readJson<T>(response: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : "Something went wrong. Try again.";
    throw new RequestError(message, response.status);
  }
  return data as T;
}

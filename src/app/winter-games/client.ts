"use client";

import { useSyncExternalStore } from "react";

import { HOST_CODE_HEADER, HOST_STORAGE_KEY, PLAYER_STORAGE_KEY } from "@/lib/winter-games/constants";

export { HOST_CODE_HEADER };

let memoryHostCode: string | null = null;

function emptySubscribe() {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

function subscribeHost(onChange: () => void) {
  window.addEventListener("winter-games-host", onChange);
  return () => window.removeEventListener("winter-games-host", onChange);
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
    // The code still lives in this tab.
  }
  window.dispatchEvent(new Event("winter-games-host"));
}

export function clearStoredHostCode() {
  memoryHostCode = null;
  try {
    sessionStorage.removeItem(HOST_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event("winter-games-host"));
}

export function useHostCode(): string | null {
  return useSyncExternalStore(subscribeHost, readStoredHostCode, () => null);
}

let seatSnapshot: { id: string; code: string } | null = null;
let seatRaw: string | null = null;

export function readPlayerSeat(): { id: string; code: string } | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(PLAYER_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === seatRaw) return seatSnapshot;
  seatRaw = raw;
  if (!raw) {
    seatSnapshot = null;
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as { id?: string; code?: string };
    seatSnapshot = parsed.id && parsed.code ? { id: parsed.id, code: parsed.code } : null;
  } catch {
    seatSnapshot = null;
  }
  return seatSnapshot;
}

export function writePlayerSeat(id: string, code: string) {
  localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({ id, code }));
  window.dispatchEvent(new Event("winter-games-player"));
}

export function clearPlayerSeat() {
  localStorage.removeItem(PLAYER_STORAGE_KEY);
  window.dispatchEvent(new Event("winter-games-player"));
}

function subscribePlayer(onChange: () => void) {
  window.addEventListener("winter-games-player", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("winter-games-player", onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function usePlayerSeat(): { id: string; code: string } | null {
  return useSyncExternalStore(subscribePlayer, readPlayerSeat, () => null);
}

export class RequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "RequestError";
    this.status = status;
  }
}

export async function getJson<T>(url: string, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(url, { cache: "no-store", headers });
  return read<T>(response);
}

export async function postJson<T>(url: string, body: unknown, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return read<T>(response);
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
      data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : "Something went wrong. Try again.";
    throw new RequestError(message, response.status);
  }
  return data as T;
}

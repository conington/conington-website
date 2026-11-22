"use client";

import { useSyncExternalStore } from "react";

import { HOST_STORAGE_KEY, PLAYER_STORAGE_KEY } from "@/lib/winter-trivia/constants";

let memoryPlayerId: string | null = null;
let memoryHostCode: string | null = null;

function emptySubscribe() {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

function subscribePlayer(onChange: () => void) {
  window.addEventListener("winter-trivia-player", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("winter-trivia-player", onChange);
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
  window.dispatchEvent(new Event("winter-trivia-player"));
}

export function clearStoredPlayerId() {
  memoryPlayerId = null;
  try {
    localStorage.removeItem(PLAYER_STORAGE_KEY);
  } catch {
    // Ignore storage failures; the in-memory id is already cleared.
  }
  window.dispatchEvent(new Event("winter-trivia-player"));
}

export function usePlayerId(): string | null {
  return useSyncExternalStore(subscribePlayer, readStoredPlayerId, () => null);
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
    // The code still lives in this tab's memory for the session.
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

export class RequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RequestError";
    this.status = status;
  }
}

export async function postJson<T>(
  url: string,
  body: unknown,
  headers?: Record<string, string>,
): Promise<T> {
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

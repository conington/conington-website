"use client";

import { useSyncExternalStore } from "react";

import { HOST_STORAGE_KEY, PLAYER_NAME_STORAGE_KEY, PLAYER_STORAGE_KEY } from "@/lib/monster-doodles/constants";

let memoryPlayerId: string | null = null;
let memoryPlayerName: string | null = null;
let memoryHostCode: string | null = null;

function emptySubscribe() {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

function subscribePlayer(onChange: () => void) {
  window.addEventListener("monster-doodles-player", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("monster-doodles-player", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readKey(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(storage: Storage, key: string, value: string) {
  try {
    storage.setItem(key, value);
  } catch {
    // Private browsing can reject storage. The tab still remembers the value.
  }
}

function removeKey(storage: Storage, key: string) {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

export function readStoredPlayerId(): string | null {
  if (memoryPlayerId) return memoryPlayerId;
  return readKey(localStorage, PLAYER_STORAGE_KEY);
}

export function readStoredPlayerName(): string | null {
  if (memoryPlayerName) return memoryPlayerName;
  return readKey(localStorage, PLAYER_NAME_STORAGE_KEY);
}

export function writeStoredPlayer(id: string, name: string) {
  memoryPlayerId = id;
  memoryPlayerName = name;
  writeKey(localStorage, PLAYER_STORAGE_KEY, id);
  writeKey(localStorage, PLAYER_NAME_STORAGE_KEY, name);
  window.dispatchEvent(new Event("monster-doodles-player"));
}

export function clearStoredPlayer() {
  memoryPlayerId = null;
  memoryPlayerName = null;
  removeKey(localStorage, PLAYER_STORAGE_KEY);
  removeKey(localStorage, PLAYER_NAME_STORAGE_KEY);
  window.dispatchEvent(new Event("monster-doodles-player"));
}

export function usePlayerId(): string | null {
  return useSyncExternalStore(subscribePlayer, readStoredPlayerId, () => null);
}

export function usePlayerName(): string | null {
  return useSyncExternalStore(subscribePlayer, readStoredPlayerName, () => null);
}

function subscribeHost(onChange: () => void) {
  window.addEventListener("monster-doodles-host", onChange);
  return () => window.removeEventListener("monster-doodles-host", onChange);
}

export function readStoredHostCode(): string | null {
  if (memoryHostCode) return memoryHostCode;
  return readKey(sessionStorage, HOST_STORAGE_KEY);
}

export function writeStoredHostCode(code: string) {
  memoryHostCode = code;
  writeKey(sessionStorage, HOST_STORAGE_KEY, code);
  window.dispatchEvent(new Event("monster-doodles-host"));
}

export function clearStoredHostCode() {
  memoryHostCode = null;
  removeKey(sessionStorage, HOST_STORAGE_KEY);
  window.dispatchEvent(new Event("monster-doodles-host"));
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

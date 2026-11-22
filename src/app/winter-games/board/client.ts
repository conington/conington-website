"use client";

import { useSyncExternalStore } from "react";

export const POLL_MS = 800;
const PLAYER_KEY = "winter-board-player:v1";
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
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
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
    throw new RequestError(message, response.status);
  }
  return data as T;
}

export async function getJson<T>(url: string): Promise<T> {
  return read<T>(await fetch(url, { cache: "no-store" }));
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  return read<T>(
    await fetch(url, {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

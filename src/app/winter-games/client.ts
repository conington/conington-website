"use client";

import { useSyncExternalStore } from "react";

import { PLAYER_STORAGE_KEY } from "@/lib/winter-games/constants";

function emptySubscribe() {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

let seatSnapshot: { id: string } | null = null;
let seatRaw: string | null = null;

export function readPlayerSeat(): { id: string } | null {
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
    const parsed = JSON.parse(raw) as { id?: string };
    seatSnapshot = parsed.id ? { id: parsed.id } : null;
  } catch {
    seatSnapshot = null;
  }
  return seatSnapshot;
}

export function writePlayerSeat(id: string) {
  localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({ id }));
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

export function usePlayerSeat(): { id: string } | null {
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

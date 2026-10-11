"use client";

import { useSyncExternalStore } from "react";

import { HOST_CODE_HEADER, HOST_STORAGE_KEY } from "@/lib/fall-fest/constants";

export { HOST_CODE_HEADER };

let memoryHostCode: string | null = null;

function emptySubscribe() {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

function subscribeHost(onChange: () => void) {
  window.addEventListener("fall-fest-host", onChange);
  return () => window.removeEventListener("fall-fest-host", onChange);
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
  window.dispatchEvent(new Event("fall-fest-host"));
}

export function clearStoredHostCode() {
  memoryHostCode = null;
  try {
    sessionStorage.removeItem(HOST_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new Event("fall-fest-host"));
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

export async function getJson<T>(url: string, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(url, { cache: "no-store", headers });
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

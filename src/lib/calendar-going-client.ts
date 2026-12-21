"use client";

import { useEffect, useSyncExternalStore } from "react";

// Browser side of the anonymous "planning to go" counts. Cards ask for
// their night's count; asks made in the same moment go out as one request.
// The phone's random id lives only in localStorage and is sent in a
// header, never in a URL.

const DEVICE_KEY = "conington-calendar-device";
type Entry = { count: number; mine: boolean };

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let version = 0;

function notify() {
  version++;
  listeners.forEach((l) => l());
}

function deviceId(): string | null {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id || !/^[a-f0-9]{32}$/.test(id)) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

async function flush() {
  timer = null;
  const keys = Array.from(pending);
  pending = new Set();
  for (let i = 0; i < keys.length; i += 80) {
    const batch = keys.slice(i, i + 80);
    try {
      const device = deviceId();
      const res = await fetch(`/api/calendar-going?k=${batch.map(encodeURIComponent).join(",")}`, {
        headers: device ? { "x-calendar-device": device } : undefined,
        cache: "no-store",
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { counts?: Record<string, number>; mine?: string[]; down?: boolean };
      if (data.down) throw new Error("down");
      for (const key of batch) {
        entries.set(key, { count: data.counts?.[key] ?? 0, mine: data.mine?.includes(key) ?? false });
      }
    } catch {
      // Offline or counts down: these cards simply show no button. They
      // ask again the next time they appear.
    }
  }
  notify();
}

function request(key: string) {
  if (entries.has(key) || pending.has(key)) return;
  pending.add(key);
  if (!timer) timer = setTimeout(flush, 60);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * The night if the server will count it, else null: yesterday (a game that
 * runs past midnight, shown under Tonight) through 119 days out.
 */
export function countableNight(day: string | null): string | null {
  if (!day) return null;
  const now = new Date();
  const first = new Date(now);
  first.setDate(now.getDate() - 1);
  const last = new Date(now);
  last.setDate(now.getDate() + 119);
  return day >= ymd(first) && day <= ymd(last) ? day : null;
}

export function goingKey(id: string, date: string): string {
  return `${id}@${date}`;
}

export function useGoing(id: string, date: string | null) {
  const key = date ? goingKey(id, date) : null;
  useSyncExternalStore(subscribe, () => version, () => 0);
  useEffect(() => {
    if (key) request(key);
  }, [key]);
  const entry = key ? entries.get(key) : undefined;

  async function toggle(): Promise<boolean> {
    if (!key || !date || !entry) return false;
    const device = deviceId();
    if (!device) return false;
    const going = !entry.mine;
    // Show the tap right away, then settle on the server's count.
    entries.set(key, { count: Math.max(0, entry.count + (going ? 1 : -1)), mine: going });
    notify();
    try {
      const res = await fetch("/api/calendar-going", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, date, device, going }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { count: number; going: boolean };
      entries.set(key, { count: data.count, mine: data.going });
      notify();
      return true;
    } catch {
      entries.set(key, entry);
      notify();
      return false;
    }
  }

  return { ready: Boolean(entry), count: entry?.count ?? 0, mine: entry?.mine ?? false, toggle };
}

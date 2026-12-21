import { createHash } from "crypto";
import { Redis } from "@upstash/redis";

import { readRedisCredentials } from "@/lib/fall-trivia/store";

// Anonymous "planning to go" counts for calendar nights. No names, emails
// or accounts: each phone sends a random id it made itself, stored here
// only as a salted hash so one phone counts once. These are other groups'
// events, so this is a heads-up count for players, not an RSVP.

export class GoingError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GoingError";
    this.status = status;
  }
}

const DOWN = "Counts are down for a minute.";
const RATE_LIMIT = 30;
const RATE_WINDOW_SECONDS = 600;
/** Caps how far one connection can pump up counts in a day. */
const DAILY_LIMIT = 60;
/** Keep a night's count this long after the night itself. */
const KEEP_AFTER_SECONDS = 60 * 60 * 24 * 14;
export const MAX_KEYS_PER_READ = 80;

const ID_RE = /^[a-z0-9][a-z0-9-]{0,119}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DEVICE_RE = /^[a-f0-9]{32}$/;

let client: Redis | null = null;
let clientKey = "";

function creds() {
  const found = readRedisCredentials();
  if (!found) throw new GoingError(DOWN, 503);
  return found;
}

function redis(): Redis {
  const { url, token } = creds();
  const key = `${url}\n${token}`;
  if (!client || clientKey !== key) {
    client = new Redis({ url, token });
    clientKey = key;
  }
  return client;
}

function root(): string {
  // Previews and local runs never touch the live counts.
  return process.env.VERCEL_ENV === "production" ? "calendar-going:live:" : "calendar-going:preview:";
}

function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}

/** A night is countable from yesterday (time zones) to 120 days out. */
export function validNight(id: unknown, date: unknown): { id: string; date: string } | null {
  if (typeof id !== "string" || typeof date !== "string") return null;
  if (!ID_RE.test(id) || !DATE_RE.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return null;
  const offset = dayNumber(date) - Math.floor(Date.now() / 86_400_000);
  if (offset < -1 || offset > 120) return null;
  return { id, date };
}

export function validDevice(device: unknown): string | null {
  return typeof device === "string" && DEVICE_RE.test(device) ? device : null;
}

function nightKey(night: { id: string; date: string }): string {
  return `${root()}${night.date}:${night.id}`;
}

function deviceHash(device: string): string {
  return createHash("sha256").update(`${creds().token}:${device}`).digest("hex").slice(0, 32);
}

export async function readCounts(
  nights: { id: string; date: string }[],
  device: string | null,
): Promise<{ counts: Record<string, number>; mine: string[] }> {
  const r = redis();
  const counts: Record<string, number> = {};
  const mine: string[] = [];
  if (nights.length === 0) return { counts, mine };
  const hashed = device ? deviceHash(device) : null;
  try {
    const pipe = r.pipeline();
    for (const night of nights) {
      pipe.scard(nightKey(night));
      if (hashed) pipe.sismember(nightKey(night), hashed);
    }
    const results = (await pipe.exec()) as unknown[];
    let i = 0;
    for (const night of nights) {
      const label = `${night.id}@${night.date}`;
      counts[label] = Number(results[i++]) || 0;
      if (hashed && Number(results[i++]) === 1) mine.push(label);
    }
  } catch {
    throw new GoingError(DOWN, 503);
  }
  return { counts, mine };
}

export async function setGoing(
  night: { id: string; date: string },
  device: string,
  going: boolean,
): Promise<{ count: number; going: boolean }> {
  const r = redis();
  const key = nightKey(night);
  const hashed = deviceHash(device);
  try {
    if (going) {
      await r.sadd(key, hashed);
      const expireAt = (dayNumber(night.date) + 1) * 86_400 + KEEP_AFTER_SECONDS;
      await r.expireat(key, expireAt);
    } else {
      await r.srem(key, hashed);
    }
    return { count: await r.scard(key), going };
  } catch {
    throw new GoingError(DOWN, 503);
  }
}

export async function allowWrite(ip: string): Promise<void> {
  const r = redis();
  // Salted, so the stored key can't be turned back into an IP address.
  const hashed = createHash("sha256").update(`${creds().token}:ip:${ip}`).digest("hex").slice(0, 24);
  const key = `${root()}rl:${hashed}`;
  const dayKey = `${root()}rld:${hashed}`;
  try {
    const [hits, dayHits] = await Promise.all([r.incr(key), r.incr(dayKey)]);
    if (hits === 1) await r.expire(key, RATE_WINDOW_SECONDS);
    if (dayHits === 1) await r.expire(dayKey, 86_400);
    if (hits > RATE_LIMIT || dayHits > DAILY_LIMIT) {
      throw new GoingError("Too many taps from this connection. Give it a while.", 429);
    }
  } catch (error) {
    if (error instanceof GoingError) throw error;
    throw new GoingError(DOWN, 503);
  }
}

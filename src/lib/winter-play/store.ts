import { Redis } from "@upstash/redis";

import { winterKey } from "@/lib/winter-games/keys";
import { memoryStoreAllowed, readRedisCredentials } from "@/lib/winter-trivia/store";

import { freshPlay, isPlayState, PlayError, type PlayState } from "./play";

/** Kept for a week, refreshed on every switch. */
const TTL_SECONDS = 60 * 60 * 24 * 7;
const dataKey = () => winterKey("winter-play");

export type PlayBackend = "redis" | "memory" | "unconfigured";

export function playBackend(): PlayBackend {
  if (readRedisCredentials()) return "redis";
  if (memoryStoreAllowed()) return "memory";
  return "unconfigured";
}

const globalMemory = globalThis as typeof globalThis & { __winterPlayMemory?: PlayState };

let redisClient: Redis | null = null;
let redisCacheKey = "";

function getRedis(): Redis {
  const creds = readRedisCredentials();
  if (!creds) throw new PlayError("The game isn't set up yet.", 503);
  const cacheKey = `${creds.url}\n${creds.token}`;
  if (!redisClient || redisCacheKey !== cacheKey) {
    redisClient = new Redis({ url: creds.url, token: creds.token });
    redisCacheKey = cacheKey;
  }
  return redisClient;
}

export async function readPlay(): Promise<PlayState> {
  const kind = playBackend();
  if (kind === "unconfigured") throw new PlayError("The game isn't set up yet.", 503);
  if (kind === "memory") return { ...(globalMemory.__winterPlayMemory ?? freshPlay()) };
  try {
    const raw = await getRedis().get<unknown>(dataKey());
    return raw != null && isPlayState(raw) ? raw : freshPlay();
  } catch {
    console.error("winter-play read failed");
    throw new PlayError("The game can't be reached. Try again in a moment.", 503);
  }
}

/** One small value, last write wins. Only the host page writes it. */
export async function writePlay(fn: (state: PlayState) => PlayState): Promise<PlayState> {
  const current = await readPlay();
  const next = fn(current);
  if (next === current) return current;
  if (playBackend() === "memory") {
    globalMemory.__winterPlayMemory = next;
    return { ...next };
  }
  try {
    await getRedis().set(dataKey(), next, { ex: TTL_SECONDS });
    return next;
  } catch {
    console.error("winter-play write failed");
    throw new PlayError("The game can't be reached. Try again in a moment.", 503);
  }
}

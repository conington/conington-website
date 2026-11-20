import { Redis } from "@upstash/redis";

import { ENDED_TTL_SECONDS, STATE_TTL_SECONDS } from "./constants";
import { GameError } from "./errors";
import { endedState, freshState, type GameState } from "./logic";

// v2 starts the live game empty. The old v1 keys are never read again, and nothing is deleted.
const DATA_KEY = process.env.VERCEL_ENV === "production" ? "winter-games:v2" : "winter-games:preview:v2";
const ENDED_KEY = `${DATA_KEY}:ended`;
const LOCK_KEY = `${DATA_KEY}:lock`;

const RELEASE_LOCK = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

export type BackendKind = "redis" | "memory" | "unconfigured";

type MemoryBucket = { state: GameState | null; endedRevision: number; queue: Promise<void> };
type Outcome<T> = { state: GameState; value: T; clear?: boolean };

const globalMemory = globalThis as typeof globalThis & { __winterGamesMemory?: MemoryBucket };

function envValue(name: string): string | undefined {
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function readRedisCredentials(): { url: string; token: string } | null {
  const pairs = [
    ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
    ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
  ] as const;
  for (const [urlKey, tokenKey] of pairs) {
    const url = envValue(urlKey);
    const token = envValue(tokenKey);
    if (url && token) return { url, token };
  }
  return null;
}

export function memoryStoreAllowed(): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (envValue("VERCEL") || envValue("VERCEL_ENV")) return false;
  return true;
}

export function backendKind(): BackendKind {
  if (readRedisCredentials()) return "redis";
  if (memoryStoreAllowed()) return "memory";
  return "unconfigured";
}

let redisClient: Redis | null = null;
let redisCacheKey = "";

function getRedis(): Redis | null {
  const creds = readRedisCredentials();
  if (!creds) return null;
  const cacheKey = `${creds.url}\n${creds.token}`;
  if (!redisClient || redisCacheKey !== cacheKey) {
    redisClient = new Redis({ url: creds.url, token: creds.token });
    redisCacheKey = cacheKey;
  }
  return redisClient;
}

function memoryBucket(): MemoryBucket {
  if (!globalMemory.__winterGamesMemory) {
    globalMemory.__winterGamesMemory = { state: freshState(), endedRevision: 0, queue: Promise.resolve() };
  }
  return globalMemory.__winterGamesMemory;
}

export function resetMemoryForTests(): void {
  if (!memoryStoreAllowed()) throw new Error("The in-memory winter store is not available.");
  globalMemory.__winterGamesMemory = { state: freshState(), endedRevision: 0, queue: Promise.resolve() };
}

function assertConfigured(): BackendKind {
  const kind = backendKind();
  if (kind === "unconfigured") throw new GameError("The game isn't set up yet.", 503);
  return kind;
}

function isGameState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<GameState>;
  return record.v === 2 && typeof record.revision === "number" && Array.isArray(record.players) && Array.isArray(record.teams);
}

export async function readGame(): Promise<GameState> {
  const kind = assertConfigured();
  if (kind === "memory") {
    const bucket = memoryBucket();
    if (bucket.state) return structuredClone(bucket.state);
    return endedState(bucket.endedRevision);
  }
  const redis = getRedis();
  if (!redis) throw new GameError("The game isn't set up yet.", 503);
  try {
    const raw = await redis.get<unknown>(DATA_KEY);
    if (isGameState(raw)) return raw;
    const ended = await redis.get<{ revision?: number }>(ENDED_KEY);
    if (ended) return endedState(ended.revision ?? 1);
    return freshState();
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("winter-games read failed");
    throw new GameError("The game can't be reached. Try again in a moment.", 503);
  }
}

export async function mutateGame<T>(fn: (state: GameState) => Outcome<T>): Promise<T> {
  const kind = assertConfigured();
  if (kind === "memory") return mutateMemory(fn);
  return mutateRedis(fn);
}

function mutateMemory<T>(fn: (state: GameState) => Outcome<T>): Promise<T> {
  const bucket = memoryBucket();
  const run = bucket.queue.then(() => {
    const current = bucket.state ? structuredClone(bucket.state) : endedState(bucket.endedRevision);
    const outcome = fn(current);
    if (outcome.clear) {
      bucket.state = null;
      bucket.endedRevision = outcome.state.revision;
    } else {
      bucket.state = outcome.state;
    }
    return outcome.value;
  });
  bucket.queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function mutateRedis<T>(fn: (state: GameState) => Outcome<T>): Promise<T> {
  const redis = getRedis();
  if (!redis) throw new GameError("The game isn't set up yet.", 503);
  const token = crypto.randomUUID();
  let acquired = false;
  try {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const set = await redis.set(LOCK_KEY, token, { nx: true, px: 4000 });
      if (set === "OK") {
        acquired = true;
        break;
      }
      await sleep(40 + Math.floor(Math.random() * 50));
    }
    if (!acquired) throw new GameError("The game is busy. Try again in a second.", 503);
    const raw = await redis.get<unknown>(DATA_KEY);
    const ended = raw == null ? await redis.get<{ revision?: number }>(ENDED_KEY) : null;
    const current = isGameState(raw) ? raw : ended ? endedState(ended.revision ?? 1) : freshState();
    const outcome = fn(structuredClone(current));
    if (outcome.clear) {
      await redis.del(DATA_KEY);
      await redis.set(ENDED_KEY, { revision: outcome.state.revision }, { ex: ENDED_TTL_SECONDS });
    } else {
      await redis.del(ENDED_KEY);
      await redis.set(DATA_KEY, outcome.state, { ex: STATE_TTL_SECONDS });
    }
    return outcome.value;
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("winter-games write failed");
    throw new GameError("The game can't be reached. Try again in a moment.", 503);
  } finally {
    if (acquired) {
      try {
        await redis.eval(RELEASE_LOCK, [LOCK_KEY], [token]);
      } catch {
        // The lock expires on its own.
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function clearing(state: GameState): Outcome<GameState> {
  const ended = endedState(state.revision + 1);
  return { state: ended, value: ended, clear: true };
}

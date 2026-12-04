import { Redis } from "@upstash/redis";

import { winterKey } from "@/lib/winter-games/keys";
import { STATE_TTL_SECONDS } from "./constants";
import { GameError } from "./errors";
import { freshState, type GameState } from "./logic";

const dataKey = () => winterKey("winter-trivia");
const lockKey = () => `${winterKey("winter-trivia")}:lock`;

const RELEASE_LOCK = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

export type BackendKind = "redis" | "memory" | "unconfigured";

type MemoryBucket = {
  state: GameState;
  queue: Promise<void>;
};

type Outcome<T> = {
  state: GameState;
  value: T;
};

const globalMemory = globalThis as typeof globalThis & {
  __winterTriviaMemory?: MemoryBucket;
};

function envValue(name: string): string | undefined {
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Accept either naming style the Vercel Marketplace integration may inject.
 * A matching pair wins; mixed names still work if only one URL and one token are set.
 * Lookups are dynamic so Next does not inline a build-time empty value.
 */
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
  const url = envValue("KV_REST_API_URL") ?? envValue("UPSTASH_REDIS_REST_URL");
  const token = envValue("KV_REST_API_TOKEN") ?? envValue("UPSTASH_REDIS_REST_TOKEN");
  if (url && token) return { url, token };
  return null;
}

/**
 * In-memory play is only for `next dev` on a laptop, when Redis is not configured.
 * Production, `next start`, and any Vercel runtime must refuse instead of inventing a scoreboard.
 */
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
  if (!globalMemory.__winterTriviaMemory) {
    globalMemory.__winterTriviaMemory = { state: freshState(), queue: Promise.resolve() };
  }
  return globalMemory.__winterTriviaMemory;
}

/** Test-only. Production calls throw so a deployed server cannot wipe itself this way. */
export function resetMemoryForTests(): void {
  if (!memoryStoreAllowed()) {
    throw new Error("The in-memory trivia store is not available.");
  }
  globalMemory.__winterTriviaMemory = { state: freshState(), queue: Promise.resolve() };
}

function assertConfigured(): BackendKind {
  const kind = backendKind();
  if (kind === "unconfigured") {
    throw new GameError("The game isn't set up yet.", 503);
  }
  return kind;
}

function isGameState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<GameState>;
  return (
    record.v === 1 &&
    typeof record.revision === "number" &&
    (record.phase === "lobby" ||
      record.phase === "question" ||
      record.phase === "reveal" ||
      record.phase === "wager" ||
      record.phase === "podium") &&
    Array.isArray(record.players) &&
    typeof record.answers === "object" &&
    record.answers != null &&
    typeof record.wagers === "object" &&
    record.wagers != null &&
    typeof record.lastPoints === "object" &&
    record.lastPoints != null
  );
}

export async function readGame(): Promise<GameState> {
  const kind = assertConfigured();
  if (kind === "memory") {
    return structuredClone(memoryBucket().state);
  }
  const redis = getRedis();
  if (!redis) throw new GameError("The game isn't set up yet.", 503);
  try {
    const raw = await redis.get<unknown>(dataKey());
    if (raw == null || !isGameState(raw)) return freshState();
    return raw;
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("winter-trivia read failed");
    throw new GameError("The scoreboard can't be reached. Try again in a moment.", 503);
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
    const outcome = fn(structuredClone(bucket.state));
    bucket.state = outcome.state;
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
      const set = await redis.set(lockKey(), token, { nx: true, px: 4000 });
      if (set === "OK") {
        acquired = true;
        break;
      }
      await sleep(40 + Math.floor(Math.random() * 50));
    }
    if (!acquired) {
      throw new GameError("The game is busy. Try again in a second.", 503);
    }
    const raw = await redis.get<unknown>(dataKey());
    const current = raw != null && isGameState(raw) ? raw : freshState();
    const outcome = fn(structuredClone(current));
    await redis.set(dataKey(), outcome.state, { ex: STATE_TTL_SECONDS });
    return outcome.value;
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("winter-trivia write failed");
    throw new GameError("The scoreboard can't be reached. Try again in a moment.", 503);
  } finally {
    if (acquired) {
      try {
        await redis.eval(RELEASE_LOCK, [lockKey()], [token]);
      } catch {
        // The lock expires on its own in a few seconds.
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

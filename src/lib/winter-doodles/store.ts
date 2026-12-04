import { Redis } from "@upstash/redis";

import { winterKey } from "@/lib/winter-games/keys";
import { memoryStoreAllowed, readRedisCredentials } from "@/lib/winter-trivia/store";

import { STATE_TTL_SECONDS } from "./constants";
import { GameError } from "./errors";
import { freshState, type GameState } from "./logic";
import type { ParsedImage } from "./images";

const dataKey = () => winterKey("winter-doodles");
const lockKey = () => `${winterKey("winter-doodles")}:lock`;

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
  images: Map<string, ParsedImage>;
  queue: Promise<void>;
};

type Outcome<T> = {
  state: GameState;
  value: T;
  saveImages?: { id: string; image: ParsedImage }[];
  deleteImageIds?: string[];
};

type StoredImage = {
  mime: ParsedImage["mime"];
  data: string;
};

const globalMemory = globalThis as typeof globalThis & {
  __winterDoodlesMemory?: MemoryBucket;
};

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
  if (!globalMemory.__winterDoodlesMemory) {
    globalMemory.__winterDoodlesMemory = {
      state: freshState(),
      images: new Map(),
      queue: Promise.resolve(),
    };
  }
  return globalMemory.__winterDoodlesMemory;
}

/** Test-only. Production calls throw so a deployed server cannot wipe itself this way. */
export function resetMemoryForTests(): void {
  if (!memoryStoreAllowed()) {
    throw new Error("The in-memory doodle store is not available.");
  }
  globalMemory.__winterDoodlesMemory = {
    state: freshState(),
    images: new Map(),
    queue: Promise.resolve(),
  };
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
      record.phase === "drawing" ||
      record.phase === "voting" ||
      record.phase === "results" ||
      record.phase === "podium") &&
    (record.drawingStartedAt == null || typeof record.drawingStartedAt === "number") &&
    Array.isArray(record.players) &&
    record.drawings != null &&
    typeof record.drawings === "object" &&
    record.votes != null &&
    typeof record.votes === "object" &&
    Array.isArray(record.galleryOrder)
  );
}

function imageKey(id: string): string {
  return `${winterKey("winter-doodles")}:img:${id}`;
}

export async function readGame(): Promise<GameState> {
  const kind = assertConfigured();
  if (kind === "memory") return structuredClone(memoryBucket().state);
  const redis = getRedis();
  if (!redis) throw new GameError("The game isn't set up yet.", 503);
  try {
    const raw = await redis.get<unknown>(dataKey());
    if (raw == null || !isGameState(raw)) return freshState();
    return raw;
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("winter-doodles read failed");
    throw new GameError("The game can't be reached. Try again in a moment.", 503);
  }
}

export async function readImage(id: string): Promise<ParsedImage | null> {
  const kind = assertConfigured();
  if (kind === "memory") {
    const found = memoryBucket().images.get(id);
    if (!found) return null;
    return { mime: found.mime, bytes: Buffer.from(found.bytes) };
  }
  const redis = getRedis();
  if (!redis) throw new GameError("The game isn't set up yet.", 503);
  try {
    const raw = await redis.get<StoredImage>(imageKey(id));
    if (!raw || (raw.mime !== "image/webp" && raw.mime !== "image/jpeg") || typeof raw.data !== "string") {
      return null;
    }
    return { mime: raw.mime, bytes: Buffer.from(raw.data, "base64") };
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("winter-doodles image read failed");
    throw new GameError("The game can't be reached. Try again in a moment.", 503);
  }
}

export async function mutateGame<T>(fn: (state: GameState) => Outcome<T>): Promise<T> {
  const kind = assertConfigured();
  if (kind === "memory") return mutateMemory(fn);
  return mutateRedis(fn);
}

function applyImages(bucket: MemoryBucket, outcome: Outcome<unknown>) {
  const deleting = new Set(outcome.deleteImageIds ?? []);
  for (const saved of outcome.saveImages ?? []) {
    bucket.images.set(saved.id, saved.image);
    deleting.delete(saved.id);
  }
  for (const id of deleting) bucket.images.delete(id);
}

function mutateMemory<T>(fn: (state: GameState) => Outcome<T>): Promise<T> {
  const bucket = memoryBucket();
  const run = bucket.queue.then(() => {
    const outcome = fn(structuredClone(bucket.state));
    bucket.state = outcome.state;
    applyImages(bucket, outcome);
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
    for (const saved of outcome.saveImages ?? []) {
      const stored: StoredImage = { mime: saved.image.mime, data: saved.image.bytes.toString("base64") };
      await redis.set(imageKey(saved.id), stored, { ex: STATE_TTL_SECONDS });
    }
    await redis.set(dataKey(), outcome.state, { ex: STATE_TTL_SECONDS });
    for (const id of outcome.deleteImageIds ?? []) {
      await redis.del(imageKey(id));
    }
    return outcome.value;
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("winter-doodles write failed");
    throw new GameError("The game can't be reached. Try again in a moment.", 503);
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

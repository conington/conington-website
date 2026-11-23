import { Redis } from "@upstash/redis";

import { winterKey } from "@/lib/winter-games/keys";
import { memoryStoreAllowed, readRedisCredentials } from "@/lib/winter-trivia/store";

import { BoardError, freshBoard, loadBoard, type BoardState } from "./logic";

/** One sitting. Refreshed on every write, so an old game ages out. */
const STATE_TTL_SECONDS = 60 * 60 * 24 * 2;

const dataKey = () => winterKey("winter-board");
const lockKey = () => `${winterKey("winter-board")}:lock`;

const RELEASE_LOCK = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

export type BoardBackend = "redis" | "memory" | "unconfigured";

export function boardBackend(): BoardBackend {
  if (readRedisCredentials()) return "redis";
  if (memoryStoreAllowed()) return "memory";
  return "unconfigured";
}

type MemoryBucket = { state: BoardState; queue: Promise<void> };

const globalMemory = globalThis as typeof globalThis & { __winterBoardMemory?: MemoryBucket };

function memoryBucket(): MemoryBucket {
  if (!globalMemory.__winterBoardMemory) {
    globalMemory.__winterBoardMemory = { state: freshBoard(), queue: Promise.resolve() };
  }
  return globalMemory.__winterBoardMemory;
}

/** Test-only. Throws on a deployed server. */
export function resetBoardMemoryForTests(): void {
  if (!memoryStoreAllowed()) throw new Error("The in-memory board is not available.");
  globalMemory.__winterBoardMemory = { state: freshBoard(), queue: Promise.resolve() };
}

let redisClient: Redis | null = null;
let redisCacheKey = "";

function getRedis(): Redis {
  const creds = readRedisCredentials();
  if (!creds) throw new BoardError("The game isn't set up yet.", 503);
  const cacheKey = `${creds.url}\n${creds.token}`;
  if (!redisClient || redisCacheKey !== cacheKey) {
    redisClient = new Redis({ url: creds.url, token: creds.token });
    redisCacheKey = cacheKey;
  }
  return redisClient;
}

function assertConfigured(): BoardBackend {
  const kind = boardBackend();
  if (kind === "unconfigured") throw new BoardError("The game isn't set up yet.", 503);
  return kind;
}

export async function readBoard(): Promise<BoardState> {
  if (assertConfigured() === "memory") return structuredClone(memoryBucket().state);
  try {
    const raw = await getRedis().get<unknown>(dataKey());
    return loadBoard(raw);
  } catch (error) {
    if (error instanceof BoardError) throw error;
    console.error("winter-board read failed");
    throw new BoardError("The board can't be reached. Try again in a moment.", 503);
  }
}

export async function mutateBoard(fn: (state: BoardState) => BoardState): Promise<BoardState> {
  if (assertConfigured() === "memory") {
    const bucket = memoryBucket();
    const run = bucket.queue.then(() => {
      const loaded = structuredClone(bucket.state);
      const next = fn(loaded);
      if (next !== loaded) bucket.state = next;
      return structuredClone(next);
    });
    bucket.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
  const redis = getRedis();
  const token = crypto.randomUUID();
  let acquired = false;
  try {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      if ((await redis.set(lockKey(), token, { nx: true, px: 4000 })) === "OK") {
        acquired = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 40 + Math.floor(Math.random() * 50)));
    }
    if (!acquired) throw new BoardError("The board is busy. Try again in a second.", 503);
    const raw = await redis.get<unknown>(dataKey());
    const loaded = loadBoard(raw);
    const next = fn(loaded);
    // A mutation that changed nothing (for example a timer another screen already settled) writes nothing.
    if (next !== loaded) await redis.set(dataKey(), next, { ex: STATE_TTL_SECONDS });
    return next;
  } catch (error) {
    if (error instanceof BoardError) throw error;
    console.error("winter-board write failed");
    throw new BoardError("The board can't be reached. Try again in a moment.", 503);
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

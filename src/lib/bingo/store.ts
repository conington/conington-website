import { Redis } from "@upstash/redis";

import { memoryStoreAllowed, readRedisCredentials } from "@/lib/fall-trivia/store";

import { STATE_TTL_SECONDS } from "./constants";
import { GameError } from "./errors";
import { freshState, type BingoPlayer, type CalledWord, type ClaimRecord, type GameState } from "./logic";
import { CARD_CELLS, FREE_INDEX } from "./lines";
import { WORD_POOL_SIZE } from "./words";

const DATA_KEY = "bingo:v1";
const LOCK_KEY = "bingo:v1:lock";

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
  __bingoMemory?: MemoryBucket;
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
  if (!globalMemory.__bingoMemory) {
    globalMemory.__bingoMemory = { state: freshState(), queue: Promise.resolve() };
  }
  return globalMemory.__bingoMemory;
}

/** Test-only. Production calls throw so a deployed server cannot wipe itself this way. */
export function resetMemoryForTests(): void {
  if (!memoryStoreAllowed()) {
    throw new Error("The in-memory bingo store is not available.");
  }
  globalMemory.__bingoMemory = { state: freshState(), queue: Promise.resolve() };
}

function assertConfigured(): BackendKind {
  const kind = backendKind();
  if (kind === "unconfigured") {
    throw new GameError("The game isn't set up yet.", 503);
  }
  return kind;
}

function isWordId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < WORD_POOL_SIZE;
}

function isPlayer(value: unknown): value is BingoPlayer {
  if (!value || typeof value !== "object") return false;
  const player = value as Partial<BingoPlayer>;
  if (typeof player.id !== "string" || typeof player.name !== "string") return false;
  if (typeof player.joinedAt !== "number" || !Array.isArray(player.cells) || !Array.isArray(player.marks)) {
    return false;
  }
  if (player.cells.length !== CARD_CELLS || player.marks.length !== CARD_CELLS) return false;
  if (player.cells[FREE_INDEX] !== null) return false;
  if (!player.cells.every((cell, index) => (index === FREE_INDEX ? cell === null : isWordId(cell)))) return false;
  if (!player.marks.every((mark) => typeof mark === "boolean")) return false;
  const bingo = player.bingo;
  if (bingo != null) {
    if (!bingo || typeof bingo !== "object") return false;
    if (typeof bingo.at !== "number" || typeof bingo.line !== "string") return false;
  }
  return true;
}

function isCalled(value: unknown): value is CalledWord {
  if (!value || typeof value !== "object") return false;
  const called = value as Partial<CalledWord>;
  return isWordId(called.wordId) && typeof called.calledAt === "number";
}

function isClaim(value: unknown): value is ClaimRecord {
  if (!value || typeof value !== "object") return false;
  const claim = value as Partial<ClaimRecord>;
  return (
    typeof claim.playerId === "string" &&
    typeof claim.name === "string" &&
    typeof claim.at === "number" &&
    typeof claim.line === "string" &&
    typeof claim.ok === "boolean"
  );
}

function isGameState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<GameState>;
  return (
    record.v === 1 &&
    typeof record.revision === "number" &&
    Array.isArray(record.called) &&
    record.called.every(isCalled) &&
    Array.isArray(record.players) &&
    record.players.every(isPlayer) &&
    Array.isArray(record.claims) &&
    record.claims.every(isClaim)
  );
}

export async function readGame(): Promise<GameState> {
  const kind = assertConfigured();
  if (kind === "memory") return structuredClone(memoryBucket().state);
  const redis = getRedis();
  if (!redis) throw new GameError("The game isn't set up yet.", 503);
  try {
    const raw = await redis.get<unknown>(DATA_KEY);
    if (raw == null || !isGameState(raw)) return freshState();
    try {
      await redis.expire(DATA_KEY, STATE_TTL_SECONDS);
    } catch {
      // The card was read. A missed TTL refresh still leaves the previous expiry.
    }
    return raw;
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("bingo read failed");
    throw new GameError("The bingo booth can't be reached. Try again in a moment.", 503);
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
      const set = await redis.set(LOCK_KEY, token, { nx: true, px: 4000 });
      if (set === "OK") {
        acquired = true;
        break;
      }
      await sleep(40 + Math.floor(Math.random() * 50));
    }
    if (!acquired) {
      throw new GameError("The game is busy. Try again in a second.", 503);
    }
    const raw = await redis.get<unknown>(DATA_KEY);
    const current = raw != null && isGameState(raw) ? raw : freshState();
    const outcome = fn(structuredClone(current));
    await redis.set(DATA_KEY, outcome.state, { ex: STATE_TTL_SECONDS });
    return outcome.value;
  } catch (error) {
    if (error instanceof GameError) throw error;
    console.error("bingo write failed");
    throw new GameError("The bingo booth can't be reached. Try again in a moment.", 503);
  } finally {
    if (acquired) {
      try {
        await redis.eval(RELEASE_LOCK, [LOCK_KEY], [token]);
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

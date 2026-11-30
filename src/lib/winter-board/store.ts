import { Redis } from "@upstash/redis";

import { winterKey } from "@/lib/winter-games/keys";
import { memoryStoreAllowed, readRedisCredentials } from "@/lib/winter-trivia/store";

import { BoardError, freshBoard, isUnsaved, loadBoard, type BoardState } from "./logic";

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
    // Raw bytes from get/eval: Upstash otherwise JSON-parses returns, so String(data)
    // becomes "[object Object]" and REPLACE_IF_RAW never matches.
    redisClient = new Redis({ url: creds.url, token: creds.token, automaticDeserialization: false });
    redisCacheKey = cacheKey;
  }
  return redisClient;
}


/**
 * The exact Redis string for compare-and-set. Our client returns raw bytes;
 * if a value was still auto-parsed, stringify it back to the compact JSON we write.
 */
function rawString(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function assertConfigured(): BoardBackend {
  const kind = boardBackend();
  if (kind === "unconfigured") throw new BoardError("The game isn't set up yet.", 503);
  return kind;
}

/**
 * Reads the board. A missing key is persisted with SET NX (first writer wins).
 * Unreadable or old-format data is replaced only if that exact raw value is still
 * in the key, so a valid board written in between is never clobbered.
 */
export async function readFromRedis(redis: Redis): Promise<BoardState> {
  // Read the raw string so a later compare-and-set can use the exact value Redis has.
  const raw = await redis.eval<string[], unknown[]>(READ_WITH_TOKEN, [dataKey(), tokenKey()], []);
  const [data] = Array.isArray(raw) ? raw : [""];
  const loaded = loadBoard(data === "" ? null : data);
  if (!isUnsaved(loaded)) return loaded;
  if (data === "" || data == null) return persistIfAbsent(redis, loaded);
  return replaceUnreadable(redis, loaded, rawString(data));
}

export async function readBoard(): Promise<BoardState> {
  if (assertConfigured() === "memory") return structuredClone(memoryBucket().state);
  try {
    return await readFromRedis(getRedis());
  } catch (error) {
    if (error instanceof BoardError) throw error;
    console.error("winter-board read failed");
    throw new BoardError("The board can't be reached. Try again in a moment.", 503);
  }
}

/** Reads the board and its write token together. */
const READ_WITH_TOKEN = `-- wb-read
local data = redis.call("get", KEYS[1])
local token = redis.call("get", KEYS[2])
return {data or "", token or ""}
`;

/**
 * Writes the board only if nobody else wrote since we read it (the token still matches).
 * One round trip for the read, one for the write: no lock to take or release.
 * If we thought the key was empty (token "") but a SET NX already created the room, do not clobber it.
 */
const WRITE_IF_UNCHANGED = `-- wb-cas
local current = redis.call("get", KEYS[2]) or ""
if current ~= ARGV[1] then
  return 0
end
if ARGV[1] == "" then
  local existing = redis.call("get", KEYS[1])
  if existing ~= false and existing ~= "" then
    return 0
  end
end
redis.call("set", KEYS[1], ARGV[3], "EX", ARGV[4])
redis.call("set", KEYS[2], ARGV[2], "EX", ARGV[4])
return 1
`;

/**
 * First persist of a missing board: SET NX so only one invented epoch is ever saved.
 * Losers get the winner's board (never their own later clock epoch).
 */
const CREATE_IF_ABSENT = `-- wb-nx
local existing = redis.call("get", KEYS[1])
if existing ~= false and existing ~= "" then
  return {existing, redis.call("get", KEYS[2]) or ""}
end
if redis.call("set", KEYS[1], ARGV[1], "NX", "EX", ARGV[3]) then
  redis.call("set", KEYS[2], ARGV[2], "EX", ARGV[3])
  return {ARGV[1], ARGV[2]}
end
return {redis.call("get", KEYS[1]) or "", redis.call("get", KEYS[2]) or ""}
`;

/**
 * Unreadable or old-format data (fails isBoardState) is treated as absent and replaced
 * only if the exact raw value we saw is still in the key. A valid board written in
 * between is kept; two racing first-saves cannot both win.
 */
const REPLACE_IF_RAW = `-- wb-replace-raw
local current = redis.call("get", KEYS[1])
if current == false then current = "" end
if current ~= ARGV[1] then
  return {0, current, redis.call("get", KEYS[2]) or ""}
end
redis.call("set", KEYS[1], ARGV[2], "EX", ARGV[4])
redis.call("set", KEYS[2], ARGV[3], "EX", ARGV[4])
return {1, ARGV[2], ARGV[3]}
`;

const tokenKey = () => `${winterKey("winter-board")}:token`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Short waits that grow a little each time: about 3 seconds in all before giving up with a 503 (which screens retry). */
const backoff = (attempt: number) => Math.min(200, Math.round(25 * 1.35 ** attempt)) + Math.floor(Math.random() * 15);
const MAX_TRIES = 24;

/** First persist of an invented board: SET NX, then return the saved room (winner or loser). */
export async function persistIfAbsent(redis: Redis, invented: BoardState): Promise<BoardState> {
  for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
    const raw = await redis.eval<string[], unknown[]>(
      CREATE_IF_ABSENT,
      [dataKey(), tokenKey()],
      [JSON.stringify(invented), crypto.randomUUID(), String(STATE_TTL_SECONDS)],
    );
    const [data] = Array.isArray(raw) ? raw : [""];
    const saved = loadBoard(data === "" ? null : data);
    if (!isUnsaved(saved)) return saved;
    await sleep(backoff(attempt));
  }
  throw new BoardError("The board is busy. Try again in a second.", 503);
}

/**
 * Replace unreadable or old-format data if the exact raw value is still there.
 * A stale token is overwritten on a successful replace so the next write can proceed.
 */
export async function replaceUnreadable(redis: Redis, invented: BoardState, expectedRaw: string): Promise<BoardState> {
  let expected = expectedRaw;
  for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
    if (expected === "") return persistIfAbsent(redis, invented);
    const raw = await redis.eval<string[], unknown[]>(
      REPLACE_IF_RAW,
      [dataKey(), tokenKey()],
      [expected, JSON.stringify(invented), crypto.randomUUID(), String(STATE_TTL_SECONDS)],
    );
    const [, data] = Array.isArray(raw) ? raw : [0, ""];
    const saved = loadBoard(data === "" ? null : data);
    if (!isUnsaved(saved)) return saved;
    expected = rawString(data);
    await sleep(backoff(attempt));
  }
  throw new BoardError("The board is busy. Try again in a second.", 503);
}

/** Set when the Redis server refuses the scripts, so the lock path is used instead. */
let scriptsBroken = false;

export async function mutateWithScripts(redis: Redis, fn: (state: BoardState) => BoardState): Promise<BoardState> {
  for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
    const raw = await redis.eval<string[], unknown[]>(READ_WITH_TOKEN, [dataKey(), tokenKey()], []);
    const [data, token] = Array.isArray(raw) ? raw : ["", ""];
    const loaded = loadBoard(data === "" ? null : data);
    const next = fn(loaded);
    // A mutation that changed nothing (for example a timer another screen already settled) writes nothing.
    if (next === loaded && !isUnsaved(loaded)) return next;
    if (isUnsaved(loaded) && data) {
      const replaced = await redis.eval<string[], unknown[]>(
        REPLACE_IF_RAW,
        [dataKey(), tokenKey()],
        [rawString(data), JSON.stringify(next), crypto.randomUUID(), String(STATE_TTL_SECONDS)],
      );
      const [status, savedRaw] = Array.isArray(replaced) ? replaced : [0, ""];
      const saved = loadBoard(savedRaw === "" ? null : savedRaw);
      if (Number(status) === 1 && !isUnsaved(saved)) return saved;
    } else {
      const written = await redis.eval<string[], number>(
        WRITE_IF_UNCHANGED,
        [dataKey(), tokenKey()],
        [rawString(token), crypto.randomUUID(), JSON.stringify(next), String(STATE_TTL_SECONDS)],
      );
      if (Number(written) === 1) return next;
    }
    await sleep(backoff(attempt));
  }
  throw new BoardError("The board is busy. Try again in a second.", 503);
}

async function mutateWithLock(redis: Redis, fn: (state: BoardState) => BoardState): Promise<BoardState> {
  const token = crypto.randomUUID();
  let acquired = false;
  try {
    for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
      if ((await redis.set(lockKey(), token, { nx: true, px: 4000 })) === "OK") {
        acquired = true;
        break;
      }
      await sleep(backoff(attempt));
    }
    if (!acquired) throw new BoardError("The board is busy. Try again in a second.", 503);
    const raw = await redis.get<unknown>(dataKey());
    const loaded = loadBoard(raw);
    const next = fn(loaded);
    if (next !== loaded || isUnsaved(loaded)) {
      await redis.set(dataKey(), next, { ex: STATE_TTL_SECONDS });
      // Anyone mid-way through a scripted write must start over.
      await redis.set(tokenKey(), crypto.randomUUID(), { ex: STATE_TTL_SECONDS });
    }
    return next;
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
  try {
    if (!scriptsBroken) {
      try {
        return await mutateWithScripts(redis, fn);
      } catch (error) {
        if (error instanceof BoardError) throw error;
        // A Redis that won't run the scripts: fall back to the lock for the rest of this server's life.
        scriptsBroken = true;
        console.error("winter-board scripted write failed; using the lock");
      }
    }
    return await mutateWithLock(redis, fn);
  } catch (error) {
    if (error instanceof BoardError) throw error;
    console.error("winter-board write failed");
    throw new BoardError("The board can't be reached. Try again in a moment.", 503);
  }
}

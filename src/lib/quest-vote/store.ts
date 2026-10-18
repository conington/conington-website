import { createHash } from "crypto";
import { Redis } from "@upstash/redis";

import { readRedisCredentials } from "@/lib/fall-trivia/store";
import {
  emptyCounts,
  isCharacterId,
  QUEST_CHARACTERS,
  type CharacterId,
  type VoteCounts,
} from "./characters";

/* Fresh 2027 namespace. The earlier quest-vote: keys hold a test ballot and stay untouched. */
const COUNT_PREFIX = "quest-vote:2027:count:";
const VOTER_PREFIX = "quest-vote:2027:voter:";
const RATE_PREFIX = "quest-vote:2027:rl:";
const RATE_LIMIT = 20;
const RATE_WINDOW_SECONDS = 600;

export class VoteError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "VoteError";
    this.status = status;
  }
}

let redisClient: Redis | null = null;
let redisCacheKey = "";

function redis(): Redis {
  const creds = readRedisCredentials();
  if (!creds) {
    throw new VoteError("Voting is down for a minute. Please try again.", 503);
  }
  const cacheKey = `${creds.url}\n${creds.token}`;
  if (!redisClient || redisCacheKey !== cacheKey) {
    redisClient = new Redis({ url: creds.url, token: creds.token });
    redisCacheKey = cacheKey;
  }
  return redisClient;
}

export function voteCookieSecret(): string {
  const creds = readRedisCredentials();
  if (!creds) {
    throw new VoteError("Voting is down for a minute. Please try again.", 503);
  }
  return creds.token;
}

function countKey(id: CharacterId): string {
  return `${COUNT_PREFIX}${id}`;
}

function asCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.trunc(value);
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  if (value == null) return 0;
  throw new VoteError("Voting is down for a minute. Please try again.", 503);
}

export async function readCounts(): Promise<VoteCounts> {
  const client = redis();
  const keys = QUEST_CHARACTERS.map((character) => countKey(character.id));
  let values: unknown[];
  try {
    values = await client.mget(...keys);
  } catch {
    throw new VoteError("Voting is down for a minute. Please try again.", 503);
  }
  const counts = emptyCounts();
  QUEST_CHARACTERS.forEach((character, index) => {
    counts[character.id] = asCount(values[index]);
  });
  return counts;
}

/**
 * One ballot per voter id. A repeat of the same id returns the stored
 * choice and does not add another count.
 */
export async function castVote(
  voterId: string,
  characterId: CharacterId,
): Promise<{ counts: VoteCounts; choice: CharacterId }> {
  const client = redis();
  const voterKey = `${VOTER_PREFIX}${voterId}`;
  try {
    const claimed = await client.set(voterKey, characterId, { nx: true });
    if (claimed === "OK") {
      try {
        await client.incr(countKey(characterId));
      } catch {
        await client.del(voterKey);
        throw new VoteError("Voting is down for a minute. Please try again.", 503);
      }
      return { counts: await readCounts(), choice: characterId };
    }
    const existing = await client.get<string>(voterKey);
    if (!isCharacterId(existing)) {
      throw new VoteError("Voting is down for a minute. Please try again.", 503);
    }
    return { counts: await readCounts(), choice: existing };
  } catch (error) {
    if (error instanceof VoteError) throw error;
    throw new VoteError("Voting is down for a minute. Please try again.", 503);
  }
}

export async function allowVoteRequest(ip: string): Promise<void> {
  const client = redis();
  const hashed = createHash("sha256").update(ip).digest("hex").slice(0, 24);
  const key = `${RATE_PREFIX}${hashed}`;
  try {
    const hits = await client.incr(key);
    if (hits === 1) await client.expire(key, RATE_WINDOW_SECONDS);
    if (hits > RATE_LIMIT) {
      throw new VoteError("Too many tries from this connection. Give it a minute.", 429);
    }
  } catch (error) {
    if (error instanceof VoteError) throw error;
    throw new VoteError("Voting is down for a minute. Please try again.", 503);
  }
}

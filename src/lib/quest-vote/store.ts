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

/* Live tallies. The earlier quest-vote: keys hold a test ballot and stay untouched. */
export const LIVE_NAMESPACE = "2027";
/** Preview and local only. Production ignores this and keeps writing to 2027. */
export const PREVIEW_TEST_NAMESPACE = "preview-test";

export type VoteNamespace = typeof LIVE_NAMESPACE | typeof PREVIEW_TEST_NAMESPACE;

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

export function voteNamespace(request: Request): VoteNamespace {
  if (process.env.VERCEL_ENV === "production") return LIVE_NAMESPACE;
  const requested = new URL(request.url).searchParams.get("ns");
  if (requested === PREVIEW_TEST_NAMESPACE) return PREVIEW_TEST_NAMESPACE;
  return LIVE_NAMESPACE;
}

/** Preview-only switch that returns the friendly outage without touching Redis. */
export function votePreviewFailure(request: Request): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  return new URL(request.url).searchParams.get("fail") === "1";
}

function prefixes(namespace: VoteNamespace) {
  const root =
    namespace === PREVIEW_TEST_NAMESPACE ? "quest-vote:preview-test:" : "quest-vote:2027:";
  return {
    count: `${root}count:`,
    voter: `${root}voter:`,
    rate: `${root}rl:`,
  };
}

function countKey(namespace: VoteNamespace, id: CharacterId): string {
  return `${prefixes(namespace).count}${id}`;
}

function asCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.trunc(value);
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  if (value == null) return 0;
  throw new VoteError("Voting is down for a minute. Please try again.", 503);
}

export async function readCounts(namespace: VoteNamespace = LIVE_NAMESPACE): Promise<VoteCounts> {
  const client = redis();
  const keys = QUEST_CHARACTERS.map((character) => countKey(namespace, character.id));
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
  namespace: VoteNamespace = LIVE_NAMESPACE,
): Promise<{ counts: VoteCounts; choice: CharacterId; already: boolean }> {
  const client = redis();
  const voterKey = `${prefixes(namespace).voter}${voterId}`;
  try {
    const claimed = await client.set(voterKey, characterId, { nx: true });
    if (claimed === "OK") {
      try {
        await client.incr(countKey(namespace, characterId));
      } catch {
        await client.del(voterKey);
        throw new VoteError("Voting is down for a minute. Please try again.", 503);
      }
      return { counts: await readCounts(namespace), choice: characterId, already: false };
    }
    const existing = await client.get<string>(voterKey);
    if (!isCharacterId(existing)) {
      throw new VoteError("Voting is down for a minute. Please try again.", 503);
    }
    return { counts: await readCounts(namespace), choice: existing, already: true };
  } catch (error) {
    if (error instanceof VoteError) throw error;
    throw new VoteError("Voting is down for a minute. Please try again.", 503);
  }
}

export async function allowVoteRequest(ip: string, namespace: VoteNamespace = LIVE_NAMESPACE): Promise<void> {
  const client = redis();
  const hashed = createHash("sha256").update(ip).digest("hex").slice(0, 24);
  const key = `${prefixes(namespace).rate}${hashed}`;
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

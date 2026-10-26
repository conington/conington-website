import { createHash, timingSafeEqual } from "node:crypto";

import { GameError } from "@/lib/fall-trivia/errors";
import { assertHostCodeHeader } from "@/lib/fall-trivia/host-code";

function envValue(name: string): string | undefined {
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * SHA-256 both sides so a length mismatch still takes the same time.
 * `timingSafeEqual` needs equal-length buffers, and the digests always are.
 */
function sameSecret(provided: string, expected: string): boolean {
  return timingSafeEqual(digest(provided), digest(expected));
}

/**
 * `x-promenade-key` matches PROMENADE_LIST_KEY.
 * A missing header or a missing env var still hashes before returning false.
 */
export function promenadeListKeyMatches(request: Request): boolean {
  const provided = request.headers.get("x-promenade-key")?.trim() ?? "";
  const expected = envValue("PROMENADE_LIST_KEY");
  if (!provided || !expected) {
    timingSafeEqual(digest(provided), digest(expected ?? ""));
    return false;
  }
  return sameSecret(provided, expected);
}

/** Host code (`x-host-code`) or the Promenade list key (`x-promenade-key`). */
export function assertPromenadeListAccess(request: Request): void {
  if (promenadeListKeyMatches(request)) return;
  const sentKey = (request.headers.get("x-promenade-key")?.trim() ?? "").length > 0;
  try {
    assertHostCodeHeader(request);
  } catch (error) {
    if (sentKey) throw new GameError("That key doesn't match.", 401);
    throw error;
  }
}

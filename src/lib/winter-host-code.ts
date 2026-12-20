import { createHash, timingSafeEqual } from "node:crypto";

import { WINTER_HOST_CODE_HEADER } from "./winter-host-code-header";

/**
 * One host code for every Winter Games host screen (Sleigh Kart, Holiday Trivia,
 * Holiday Doodles, and the game switcher). Set WINTER_HOST_CODE in the Vercel
 * project settings. Until it is set, host actions stay locked.
 */
function readHostCode(): string | undefined {
  const value = process.env.WINTER_HOST_CODE;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export type WinterHostCheck = { ok: true } | { ok: false; message: string; status: number };

/** Checks the host code header. Both sides are hashed so a wrong length takes the same time. */
export function checkWinterHost(request: Request): WinterHostCheck {
  const expected = readHostCode();
  const provided = request.headers.get(WINTER_HOST_CODE_HEADER)?.trim() ?? "";
  const matches = timingSafeEqual(digest(provided), digest(expected ?? ""));
  if (!expected) {
    return {
      ok: false,
      message: "The host code isn't set up yet. Add WINTER_HOST_CODE in the project settings, then try again.",
      status: 503,
    };
  }
  if (!provided) return { ok: false, message: "Enter the host code to do that.", status: 401 };
  if (!matches) return { ok: false, message: "That host code doesn't match.", status: 401 };
  return { ok: true };
}

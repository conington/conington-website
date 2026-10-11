import { createHash, timingSafeEqual } from "node:crypto";

import { GameError } from "@/lib/bingo/errors";

import { HOST_CODE_HEADER } from "./constants";

function envValue(name: string): string | undefined {
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function readHostCode(): string | undefined {
  return envValue("FALL_FEST_HOST_CODE");
}

export function hostCodeConfigured(): boolean {
  return readHostCode() != null;
}

export function hostCodeFrom(request: Request): string | null {
  return request.headers.get(HOST_CODE_HEADER);
}

export function assertHostCode(provided: string | null | undefined): void {
  const expected = readHostCode();
  if (!expected) {
    throw new GameError(
      "The host code isn't configured yet. Add FALL_FEST_HOST_CODE in the project settings, then try again.",
      503,
    );
  }
  const attempt = provided?.trim() ?? "";
  if (!attempt || !codesMatch(attempt, expected)) {
    throw new GameError(attempt ? "That code doesn't match." : "Enter the host code to do that.", 401);
  }
}

function codesMatch(provided: string, expected: string): boolean {
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

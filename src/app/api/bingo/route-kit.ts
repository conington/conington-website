import { NextResponse } from "next/server";
import { connection } from "next/server";

import { GameError, isGameError } from "@/lib/bingo/errors";
import { backendKind } from "@/lib/bingo/store";

const PLAYER_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function noStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function handle(work: () => Promise<unknown>): Promise<NextResponse> {
  await connection();
  try {
    if (backendKind() === "unconfigured") {
      return noStore({ error: "The game isn't set up yet." }, 503);
    }
    return noStore(await work());
  } catch (error) {
    if (isGameError(error)) {
      return noStore({ error: error.message }, error.status);
    }
    console.error("bingo request failed");
    return noStore({ error: "Something went wrong. Try again." }, 500);
  }
}

export async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new GameError("That request didn't look right.", 400);
  }
}

export function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new GameError("That request didn't look right.", 400);
  }
  return value as Record<string, unknown>;
}

export function playerIdFrom(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return PLAYER_ID.test(trimmed) ? trimmed : null;
}

export function requirePlayerId(value: unknown): string {
  const playerId = playerIdFrom(value);
  if (!playerId) throw new GameError("Join the game before you do that.", 400);
  return playerId;
}

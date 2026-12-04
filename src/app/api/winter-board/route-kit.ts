import { connection, NextResponse } from "next/server";

import { BoardError } from "@/lib/winter-board/logic";
import { boardBackend } from "@/lib/winter-board/store";

const PLAYER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function noStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function handle(work: () => Promise<unknown>): Promise<NextResponse> {
  await connection();
  try {
    if (boardBackend() === "unconfigured") return noStore({ error: "The game isn't set up yet." }, 503);
    return noStore(await work());
  } catch (error) {
    if (error instanceof BoardError || (error instanceof Error && error.name === "BoardError")) {
      const code = (error as BoardError).code;
      return noStore(code ? { error: error.message, code } : { error: error.message }, (error as BoardError).status ?? 400);
    }
    console.error("winter-board request failed");
    return noStore({ error: "Something went wrong. Try again." }, 500);
  }
}

export async function readRecord(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new BoardError("That request didn't look right.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new BoardError("That request didn't look right.");
  return body as Record<string, unknown>;
}

export function playerIdFrom(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return PLAYER_ID.test(trimmed) ? trimmed : null;
}

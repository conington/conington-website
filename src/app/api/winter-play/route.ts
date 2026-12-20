import { connection, NextResponse } from "next/server";

import { PlayError, setActive } from "@/lib/winter-play/play";
import { readPlay, writePlay } from "@/lib/winter-play/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

// No host code, by request. Anyone with the host link can switch games.

function noStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" },
  });
}

async function handle(work: () => Promise<unknown>): Promise<NextResponse> {
  await connection();
  try {
    return noStore(await work());
  } catch (error) {
    if (error instanceof PlayError) return noStore({ error: error.message }, error.status);
    console.error("winter-play request failed");
    return noStore({ error: "Something went wrong. Try again." }, 500);
  }
}

export async function GET() {
  return handle(() => readPlay());
}

export async function POST(request: Request) {
  return handle(async () => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new PlayError("That request didn't look right.");
    }
    const active = body && typeof body === "object" ? (body as { active?: unknown }).active : undefined;
    return writePlay((state) => setActive(state, active, Date.now()));
  });
}

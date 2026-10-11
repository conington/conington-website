import { connection, NextResponse } from "next/server";

import { GameError, isGameError } from "@/lib/monster-doodles/errors";
import { backendKind, readGame, readImage } from "@/lib/monster-doodles/store";
import { idFrom, noStore } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  await connection();
  try {
    if (backendKind() === "unconfigured") {
      return noStore({ error: "The game isn't set up yet." }, 503);
    }
    const id = idFrom(new URL(request.url).searchParams.get("id"));
    if (!id) return noStore({ error: "That doodle isn't here." }, 404);
    const state = await readGame();
    const visible = state.phase === "voting" || state.phase === "results" || state.phase === "podium";
    const known = visible && state.galleryOrder.includes(id);
    if (!known) return noStore({ error: "That doodle isn't here." }, 404);
    const image = await readImage(id);
    if (!image) return noStore({ error: "That doodle isn't here." }, 404);
    return new NextResponse(new Uint8Array(image.bytes), {
      status: 200,
      headers: {
        "Content-Type": image.mime,
        "Content-Length": String(image.bytes.length),
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    if (isGameError(error) || error instanceof GameError) {
      return noStore({ error: error.message }, error.status);
    }
    console.error("monster-doodles image request failed");
    return noStore({ error: "Something went wrong. Try again." }, 500);
  }
}

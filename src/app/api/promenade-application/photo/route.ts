import { NextResponse } from "next/server";

import { GameError } from "@/lib/fall-trivia/errors";
import { assertHostCodeHeader } from "@/lib/fall-trivia/host-code";
import { PromenadeError } from "@/lib/promenade-error";
import { readPromenadePhoto } from "@/lib/promenade-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function GET(request: Request) {
  try {
    assertHostCodeHeader(request);
  } catch (error) {
    if (error instanceof GameError) return json({ error: error.message }, error.status);
    return json({ error: "Enter the host code to do that." }, 401);
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id") || "";
  const slot = url.searchParams.get("slot") || "";
  if (!id || !slot) return json({ error: "That photo was not found." }, 404);

  try {
    const photo = await readPromenadePhoto(id, slot);
    if (!photo) return json({ error: "That photo was not found." }, 404);
    return new NextResponse(new Uint8Array(photo.bytes), {
      status: 200,
      headers: {
        "Content-Type": photo.mimeType,
        "Cache-Control": "no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    if (error instanceof PromenadeError) return json({ error: error.message }, error.status);
    console.error("promenade photo read failed");
    return json({ error: "We couldn't read that photo. Please try again." }, 502);
  }
}

import { NextResponse } from "next/server";

import {
  allowWrite,
  GoingError,
  MAX_KEYS_PER_READ,
  readCounts,
  setGoing,
  validDevice,
  validNight,
} from "@/lib/calendar-going";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" },
  });
}

function fail(error: unknown) {
  if (error instanceof GoingError) return json({ error: error.message }, error.status);
  console.error("calendar-going request failed");
  return json({ error: "Counts are down for a minute." }, 503);
}

function clientIp(request: Request): string {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

// GET ?k=<listing id>@<YYYY-MM-DD>,... (the phone's random id, if any, in
// the x-calendar-device header, never the URL).
export async function GET(request: Request) {
  try {
    const raw = new URL(request.url).searchParams.get("k") ?? "";
    const nights = raw
      .split(",")
      .slice(0, MAX_KEYS_PER_READ)
      .map((part) => {
        const at = part.lastIndexOf("@");
        return at > 0 ? validNight(part.slice(0, at), part.slice(at + 1)) : null;
      })
      .filter((n): n is { id: string; date: string } => n !== null);
    const device = validDevice(request.headers.get("x-calendar-device"));
    return json(await readCounts(nights, device));
  } catch (error) {
    // Reads never fail loudly: the cards just hide the button.
    if (!(error instanceof GoingError)) console.error("calendar-going read failed");
    return json({ counts: {}, mine: [], down: true });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const night = validNight(body?.id, body?.date);
    const device = validDevice(body?.device);
    if (!night || !device || typeof body?.going !== "boolean") {
      return json({ error: "That night can't be counted." }, 400);
    }
    await allowWrite(clientIp(request));
    return json(await setGoing(night, device, body.going));
  } catch (error) {
    return fail(error);
  }
}

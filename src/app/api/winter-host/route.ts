import { connection, NextResponse } from "next/server";

import { checkWinterHost } from "@/lib/winter-host-code";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/** Lets a host screen confirm its saved code before showing the controls. Changes nothing. */
export async function POST(request: Request) {
  await connection();
  const check = checkWinterHost(request);
  const headers = { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" };
  if (!check.ok) return NextResponse.json({ error: check.message }, { status: check.status, headers });
  return NextResponse.json({ ok: true }, { headers });
}

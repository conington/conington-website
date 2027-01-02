import { NextResponse } from "next/server";
import { askVendorScript, readVendorDecision } from "@/lib/vendor-decision";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" },
  });
}

// The long random token from the email is what allows a decision. Only POST
// exists, so opening or scanning a link can't reach the vendor by itself.
export async function POST(request: Request) {
  const raw = await request.text();
  let body: Record<string, unknown> | null = null;
  try {
    if (raw.length <= 1_000) body = JSON.parse(raw);
  } catch {}
  const decision = readVendorDecision(body);
  const action = body?.action;
  if (!decision || (action !== "look" && action !== "decide")) {
    return json({ error: "This link isn't complete. Use the buttons in the application email." }, 400);
  }
  try {
    return json(await askVendorScript(action, decision));
  } catch (error) {
    console.error("vendor decision failed", error instanceof Error ? error.message : "error");
    return json({ error: "No answer came back. Try again. The vendor never gets the email twice." }, 502);
  }
}

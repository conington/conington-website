import { NextResponse } from "next/server";
import {
  allowSubmission,
  parseSubmission,
  saveSubmission,
  SubmissionError,
} from "@/lib/calendar-submissions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" },
  });
}

// "Add your game". Saves the game and gives the form an id to put in its email
// as a review link. If this fails, the form still sends the email without it.
export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 20_000) return json({ error: "That's too long. Please shorten the notes." }, 400);
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw) as Record<string, unknown>;
      if (!body || typeof body !== "object") throw new Error("not an object");
    } catch {
      return json({ error: "That couldn't be read. Please try again." }, 400);
    }
    // Hidden field people never see. Bots fill it in.
    if (typeof body._honey === "string" && body._honey.trim()) return json({ status: "received" });
    const submission = parseSubmission(body);
    const ip =
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    await allowSubmission(ip);
    return json({ status: "received", review: await saveSubmission(submission) });
  } catch (error) {
    if (error instanceof SubmissionError) return json({ error: error.message }, error.status);
    console.error("calendar submission failed");
    return json({ error: "Something went wrong." }, 500);
  }
}

import { NextResponse } from "next/server";
import {
  allowSubmission,
  dropSubmission,
  emailSubmission,
  parseSubmission,
  saveSubmission,
  SENDER_MESSAGE_URL,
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

// "Add your game". A 5xx tells the form to send the plain email itself, so a
// storage or email problem here never loses a submission.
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
    const contact = typeof body["Contact (submitter)"] === "string" ? body["Contact (submitter)"].trim().slice(0, 254) : "";
    const ip =
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    await allowSubmission(ip);
    const token = await saveSubmission(submission);
    const relay = (process.env.VERCEL_ENV !== "production" && process.env.CALENDAR_TEST_RELAY_URL) || SENDER_MESSAGE_URL;
    const email = await emailSubmission(submission, contact, token, relay);
    if (email.state !== "sent") {
      // After a timeout the email may still arrive, so its link has to work.
      if (email.state === "refused") await dropSubmission(token);
      return json({ error: "The email didn't go out.", code: email.code }, 502);
    }
    return json({ status: "received" });
  } catch (error) {
    if (error instanceof SubmissionError) return json({ error: error.message }, error.status);
    console.error("calendar submission failed");
    return json({ error: "Something went wrong." }, 500);
  }
}

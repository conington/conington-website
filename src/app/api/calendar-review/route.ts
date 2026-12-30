import { NextResponse } from "next/server";
import { approve, checkLink, loadReview, SubmissionError, takeDown } from "@/lib/calendar-submissions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" },
  });
}

// Everything here needs the secret from the review link in the email.
// Nothing changes on a GET, so a mail scanner opening the link does nothing.
export async function POST(request: Request) {
  try {
    const raw = await request.text();
    const body = (raw.length <= 20_000 ? JSON.parse(raw) : null) as Record<string, unknown> | null;
    switch (body?.action) {
      case "load":
        return json(await loadReview(body.token));
      case "check-link":
        return json({ found: await checkLink(body.token, body.link) });
      case "approve":
        return json(await approve(body.token, body.draft));
      case "take-down":
        return json({ status: await takeDown(body.token) });
      default:
        return json({ error: "That couldn't be read." }, 400);
    }
  } catch (error) {
    if (error instanceof SubmissionError) return json({ error: error.message }, error.status);
    if (error instanceof SyntaxError) return json({ error: "That couldn't be read." }, 400);
    console.error("calendar review failed", error instanceof Error ? error.name : "error");
    return json({ error: "Something went wrong. Nothing was changed." }, 500);
  }
}

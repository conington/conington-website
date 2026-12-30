import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { approve, checkLink, loadReview, reviewKeyMatches, SubmissionError, takeDown } from "@/lib/calendar-submissions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" },
  });
}

const KEY_COOKIE = "calendar-review-key";

// Everything here needs the review key, entered once per device and kept in a
// cookie that page scripts and other sites can't read or use.
export async function POST(request: Request) {
  try {
    const raw = await request.text();
    const body = (raw.length <= 20_000 ? JSON.parse(raw) : null) as Record<string, unknown> | null;
    const jar = await cookies();
    if (body?.action === "unlock") {
      if (!reviewKeyMatches(body.key)) return json({ error: "That key isn't right. Copy the whole thing and try again." }, 401);
      jar.set(KEY_COOKIE, String(body.key), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/api/calendar-review",
        maxAge: 60 * 60 * 24 * 400,
      });
      return json({ status: "unlocked" });
    }
    if (!reviewKeyMatches(jar.get(KEY_COOKIE)?.value)) return json({ error: "This device isn't set up yet.", locked: true }, 401);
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

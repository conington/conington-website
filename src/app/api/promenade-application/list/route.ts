import { NextResponse } from "next/server";

import { GameError } from "@/lib/fall-trivia/errors";
import { PromenadeError } from "@/lib/promenade-error";
import { assertPromenadeListAccess } from "@/lib/promenade-list-auth";
import { listPromenadeApplications, parseSinceParam } from "@/lib/promenade-store";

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
    assertPromenadeListAccess(request);
  } catch (error) {
    if (error instanceof GameError) return json({ error: error.message }, error.status);
    return json({ error: "Enter the host code to do that." }, 401);
  }

  const since = parseSinceParam(new URL(request.url).searchParams.get("since"));
  if (!since.ok) return json({ error: "since must be an ISO date." }, 400);

  try {
    const applications = await listPromenadeApplications(since.sinceMs, new URL(request.url).origin);
    return json({ applications });
  } catch (error) {
    if (error instanceof PromenadeError) return json({ error: error.message }, error.status);
    console.error("promenade list failed");
    return json({ error: "We couldn't read the applications. Please try again." }, 502);
  }
}

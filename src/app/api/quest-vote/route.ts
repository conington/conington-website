import { NextResponse } from "next/server";

import { isCharacterId, totalVotes, type CharacterId } from "@/lib/quest-vote/characters";
import { isVoterId, QUEST_VOTE_COOKIE, readVoteCookie, signVoteCookie } from "@/lib/quest-vote/cookie";
import { allowVoteRequest, castVote, readCounts, VoteError, voteCookieSecret } from "@/lib/quest-vote/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

function noStore(body: unknown, status = 200, cookie?: { voterId: string; choice: CharacterId }): NextResponse {
  const response = NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
  if (cookie) {
    response.cookies.set(QUEST_VOTE_COOKIE, signVoteCookie(cookie, voteCookieSecret()), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
    });
  }
  return response;
}

function fail(error: unknown): NextResponse {
  if (error instanceof VoteError) return noStore({ error: error.message }, error.status);
  console.error("quest-vote request failed");
  return noStore({ error: "Voting is down for a minute. Please try again." }, 503);
}

function cookieVote(request: Request) {
  const header = request.headers.get("cookie") ?? "";
  const match = header.match(/(?:^|;\s*)quest_vote=([^;]+)/);
  const token = match?.[1] ? decodeURIComponent(match[1]) : undefined;
  try {
    return readVoteCookie(token, voteCookieSecret());
  } catch (error) {
    if (error instanceof VoteError) return null;
    throw error;
  }
}

function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

export async function GET(request: Request) {
  try {
    const counts = await readCounts();
    const vote = cookieVote(request);
    return noStore({
      counts,
      total: totalVotes(counts),
      choice: vote?.choice ?? null,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    await allowVoteRequest(clientIp(request));
    const existing = cookieVote(request);
    if (existing) {
      const counts = await readCounts();
      return noStore({
        counts,
        total: totalVotes(counts),
        choice: existing.choice,
      });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return noStore({ error: "Pick one of the seven characters." }, 400);
    }
    if (!body || typeof body !== "object") {
      return noStore({ error: "Pick one of the seven characters." }, 400);
    }
    const record = body as { characterId?: unknown; voterId?: unknown };
    if (!isCharacterId(record.characterId) || !isVoterId(record.voterId)) {
      return noStore({ error: "Pick one of the seven characters." }, 400);
    }

    const result = await castVote(record.voterId, record.characterId);
    return noStore(
      {
        counts: result.counts,
        total: totalVotes(result.counts),
        choice: result.choice,
      },
      200,
      { voterId: record.voterId, choice: result.choice },
    );
  } catch (error) {
    return fail(error);
  }
}

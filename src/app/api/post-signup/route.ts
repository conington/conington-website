import { NextResponse } from "next/server";

import { normalizeSignupEmail, SignupError, subscribeToPost } from "@/lib/post-signup";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Enter an email address." }, 400);
  }
  const email = normalizeSignupEmail(
    payload && typeof payload === "object" ? (payload as { email?: unknown }).email : undefined,
  );
  if (!email) return json({ error: "Enter an email address." }, 400);

  try {
    const status = await subscribeToPost(email);
    return json({ status });
  } catch (error) {
    if (error instanceof SignupError) return json({ error: error.message }, error.status);
    console.error("post signup failed");
    return json({ error: "Signup is down for a minute. Please try again." }, 502);
  }
}

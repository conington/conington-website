import { connection, NextResponse } from "next/server";

import { isGameError } from "@/lib/fall-fest/errors";
import { assertHostCode, hostCodeFrom } from "@/lib/fall-fest/host-code";
import { hostHubPayload } from "@/lib/fall-fest/host-hub";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

function noStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function GET(request: Request) {
  await connection();
  try {
    assertHostCode(hostCodeFrom(request));
    return noStore(hostHubPayload());
  } catch (error) {
    if (isGameError(error)) {
      return noStore({ error: error.message }, error.status);
    }
    console.error("fall-fest host request failed");
    return noStore({ error: "Something went wrong. Try again." }, 500);
  }
}

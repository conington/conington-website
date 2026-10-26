import { after, NextResponse } from "next/server";

import {
  PromenadeError,
  parsePromenadeForm,
  promenadeApplicationsOpen,
  submitPromenadeApplication,
} from "@/lib/promenade-application";
import { queuePromenadeWebhook } from "@/lib/promenade-webhook";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 30;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function POST(request: Request) {
  if (!promenadeApplicationsOpen()) {
    return json({ error: "Applications aren't open yet." }, 503);
  }

  const declared = Number(request.headers.get("content-length") || "0");
  if (declared > 4_000_000) {
    return json(
      {
        error: "Those photos are too big together. Please remove one.",
        field: "photos",
      },
      400,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(
      { error: "That application could not be read. Check the photos and try again.", field: "photos" },
      400,
    );
  }

  const honeypot = form.get("company_url");
  if (typeof honeypot === "string" && honeypot.trim()) {
    return json({ error: "That application could not be submitted." }, 400);
  }

  const parsed = await parsePromenadeForm(form);
  if (!parsed.ok) return json({ error: parsed.error, field: parsed.field }, 400);

  try {
    const saved = await submitPromenadeApplication(parsed.value);
    queuePromenadeWebhook(saved, after);
    return json({ status: "received" });
  } catch (error) {
    if (error instanceof PromenadeError) return json({ error: error.message }, error.status);
    console.error("promenade application failed");
    return json({ error: "We couldn't send that application. Please try again." }, 502);
  }
}

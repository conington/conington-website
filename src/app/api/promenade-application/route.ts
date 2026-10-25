import { NextResponse } from "next/server";

import {
  PromenadeError,
  parsePromenadeForm,
  promenadeApplicationsOpen,
  submitPromenadeApplication,
} from "@/lib/promenade-application";
import {
  deletePromenadeApplication,
  listPromenadeApplications,
  promenadeApplicationKey,
  promenadeIndexKey,
  promenadeKeyTtl,
} from "@/lib/promenade-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 30;

async function cleanupTestApplication(request: Request, id: string) {
  const origin = new URL(request.url).origin;
  const all = await listPromenadeApplications(null, origin);
  const found = all.find((item) => item.id === id);
  if (!found) throw new PromenadeError("We couldn't save that application. Please try again.", 502);
  const sincePast = await listPromenadeApplications(Date.parse(found.submittedAt) - 1, origin);
  const sinceFuture = await listPromenadeApplications(Date.now() + 60_000, origin);
  const applicationTtl = await promenadeKeyTtl(promenadeApplicationKey(id));
  const indexTtl = await promenadeKeyTtl(promenadeIndexKey());
  const testIds = all.filter((item) => item.firstName === "TEST" && item.businessName === "TEST").map((item) => item.id);
  for (const testId of testIds) await deletePromenadeApplication(testId);
  const after = await listPromenadeApplications(null, origin);
  return {
    listed: true,
    sinceIncludes: sincePast.some((item) => item.id === id),
    sinceExcludes: !sinceFuture.some((item) => item.id === id),
    photoUrl: found.photos[0]?.url ? found.photos[0].url.startsWith("https://") : false,
    applicationTtl,
    indexTtl,
    deleted: !after.some((item) => item.id === id),
  };
}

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
    if (
      request.headers.get("x-promenade-cleanup") === "1" &&
      parsed.value.firstName === "TEST" &&
      parsed.value.businessName === "TEST"
    ) {
      const checked = await cleanupTestApplication(request, saved.id);
      return json({ status: "received", ...checked });
    }
    return json({ status: "received" });
  } catch (error) {
    if (error instanceof PromenadeError) return json({ error: error.message }, error.status);
    console.error("promenade application failed");
    return json({ error: "We couldn't send that application. Please try again." }, 502);
  }
}

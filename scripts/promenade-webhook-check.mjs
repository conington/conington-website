/**
 * Local check for the Promenade webhook notice.
 * Run: node --experimental-strip-types scripts/promenade-webhook-check.mjs
 * Uses a fake key and a local server. Does not print the key.
 */
import assert from "node:assert/strict";
import http from "node:http";

const {
  buildPromenadeWebhookPayload,
  promenadeWebhookAuthHeader,
  queuePromenadeWebhook,
} = await import("../src/lib/promenade-webhook.ts");

const KEY = "promenade-webhook-test-key";
const EMAIL = "vendor@example.com";

const source = {
  id: "3247ea8c-3d05-4704-b606-e3cbd2578f3f",
  submittedAt: "2026-10-26T18:04:00.000Z",
  firstName: "Ada",
  lastName: "Lovelace",
  email: EMAIL,
  businessName: "Analytical Engines",
  phone: "555-0100",
  whatYouSell: "Prints",
  website: "https://example.com",
  facebook: "https://facebook.com/example",
  instagram: "https://instagram.com/example",
  otherSocial: "",
  vendorAgreement: "Yes",
  promotion: "No",
  spots: "2",
  photos: [
    { slot: "productPhoto3", url: "https://example.public.blob.vercel-storage.com/p3.jpg" },
    { slot: "logo", url: "https://example.public.blob.vercel-storage.com/logo.jpg" },
    { slot: "productPhoto2", url: "" },
    { slot: "productPhoto1", url: "https://example.public.blob.vercel-storage.com/p1.jpg" },
  ],
};

const expectedPayload = {
  type: "promenade-application",
  id: source.id,
  submittedAt: source.submittedAt,
  firstName: source.firstName,
  lastName: source.lastName,
  email: source.email,
  businessName: source.businessName,
  phone: source.phone,
  whatYouSell: source.whatYouSell,
  website: source.website,
  facebook: source.facebook,
  instagram: source.instagram,
  otherSocial: source.otherSocial,
  logoUrl: "https://example.public.blob.vercel-storage.com/logo.jpg",
  productPhotoUrls: [
    "https://example.public.blob.vercel-storage.com/p1.jpg",
    "https://example.public.blob.vercel-storage.com/p3.jpg",
  ],
  vendorAgreement: "Yes",
  promotion: "No",
  spots: "2",
};

const hits = [];
let mode = "ok";

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  hits.push({
    method: req.method,
    headers: req.headers,
    body: raw ? JSON.parse(raw) : null,
  });
  if (mode === "slow") {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 8_000);
      req.on("close", () => {
        clearTimeout(timer);
        resolve();
      });
    });
    return;
  }
  res.writeHead(mode === "fail" ? 500 : 204);
  res.end(mode === "fail" ? "no" : "");
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
const url = `http://127.0.0.1:${address.port}/hook`;

function applicantResponse() {
  const pending = [];
  const started = performance.now();
  queuePromenadeWebhook(source, (task) => {
    pending.push(task());
  });
  return {
    body: { status: "received" },
    elapsed: performance.now() - started,
    pending,
  };
}

function loggedText(lines) {
  return JSON.stringify(lines);
}

function assertLogIsSafe(lines) {
  const text = loggedText(lines);
  assert.equal(text.includes(KEY), false);
  assert.equal(text.includes(EMAIL), false);
  assert.equal(text.includes(source.firstName), false);
  assert.equal(text.includes(url), false);
}

async function withLogs(run) {
  const lines = [];
  const original = console.error;
  console.error = (...args) => {
    lines.push(args);
  };
  try {
    await run();
  } finally {
    console.error = original;
  }
  assertLogIsSafe(lines);
  return lines;
}

try {
  assert.deepEqual(buildPromenadeWebhookPayload(source), expectedPayload);
  assert.deepEqual(promenadeWebhookAuthHeader("Authorization", KEY), {
    name: "Authorization",
    value: `Bearer ${KEY}`,
  });
  assert.deepEqual(promenadeWebhookAuthHeader("authorization", KEY), {
    name: "Authorization",
    value: `Bearer ${KEY}`,
  });
  assert.deepEqual(promenadeWebhookAuthHeader("X-Webhook-Key", KEY), {
    name: "X-Webhook-Key",
    value: KEY,
  });
  assert.equal(promenadeWebhookAuthHeader("Authorization", ""), null);

  process.env.PROMENADE_WEBHOOK_URL = url;
  process.env.PROMENADE_WEBHOOK_KEY = KEY;
  delete process.env.PROMENADE_WEBHOOK_KEY_HEADER;

  const okLogs = await withLogs(async () => {
    const result = applicantResponse();
    assert.deepEqual(result.body, { status: "received" });
    assert.ok(result.elapsed < 200, `submit waited ${result.elapsed}ms`);
    await Promise.all(result.pending);
  });
  assert.equal(okLogs.length, 0);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].method, "POST");
  assert.equal(hits[0].headers.authorization, `Bearer ${KEY}`);
  assert.equal(hits[0].headers["content-type"], "application/json");
  assert.deepEqual(hits[0].body, expectedPayload);

  hits.length = 0;
  process.env.PROMENADE_WEBHOOK_KEY_HEADER = "X-Webhook-Key";
  const custom = applicantResponse();
  await Promise.all(custom.pending);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].headers["x-webhook-key"], KEY);
  assert.equal(hits[0].headers.authorization, undefined);
  assert.deepEqual(custom.body, { status: "received" });

  hits.length = 0;
  delete process.env.PROMENADE_WEBHOOK_URL;
  const skipped = applicantResponse();
  assert.equal(skipped.pending.length, 0);
  assert.deepEqual(skipped.body, { status: "received" });
  await Promise.all(skipped.pending);
  assert.equal(hits.length, 0);

  process.env.PROMENADE_WEBHOOK_URL = url;
  delete process.env.PROMENADE_WEBHOOK_KEY;
  delete process.env.PROMENADE_WEBHOOK_KEY_HEADER;
  hits.length = 0;
  const unsigned = applicantResponse();
  await Promise.all(unsigned.pending);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].headers.authorization, undefined);
  assert.deepEqual(unsigned.body, { status: "received" });

  process.env.PROMENADE_WEBHOOK_KEY = KEY;
  mode = "fail";
  hits.length = 0;
  const failLogs = await withLogs(async () => {
    const failed = applicantResponse();
    assert.deepEqual(failed.body, { status: "received" });
    assert.ok(failed.elapsed < 200, `failing webhook blocked submit for ${failed.elapsed}ms`);
    await Promise.all(failed.pending);
  });
  assert.equal(hits.length, 1);
  assert.deepEqual(failLogs, [["promenade webhook failed", 500]]);

  mode = "slow";
  hits.length = 0;
  const slowLogs = await withLogs(async () => {
    const slow = applicantResponse();
    assert.deepEqual(slow.body, { status: "received" });
    assert.ok(slow.elapsed < 200, `slow webhook blocked submit for ${slow.elapsed}ms`);
    const started = performance.now();
    await Promise.all(slow.pending);
    const waited = performance.now() - started;
    assert.ok(waited >= 4_500 && waited < 7_000, `timeout was ${waited}ms`);
  });
  assert.equal(hits.length, 1);
  assert.equal(slowLogs.length, 1);
  assert.equal(slowLogs[0][0], "promenade webhook failed");
  assert.equal(typeof slowLogs[0][1], "string");

  const scheduleLogs = await withLogs(async () => {
    let threw = false;
    try {
      queuePromenadeWebhook(source, () => {
        throw new Error(`schedule failed ${KEY} ${EMAIL}`);
      });
    } catch {
      threw = true;
    }
    assert.equal(threw, false);
  });
  assert.deepEqual(scheduleLogs, [["promenade webhook failed", "Error"]]);

  console.log(`promenade webhook check passed (timeout error: ${slowLogs[0][1]})`);
} finally {
  delete process.env.PROMENADE_WEBHOOK_URL;
  delete process.env.PROMENADE_WEBHOOK_KEY;
  delete process.env.PROMENADE_WEBHOOK_KEY_HEADER;
  await new Promise((resolve) => server.close(resolve));
}

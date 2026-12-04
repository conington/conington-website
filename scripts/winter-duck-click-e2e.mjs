// Sleigh Kart: a click must never be dropped around DUCK!
//
// Run against a LOCAL server only (never the live site; the test API is off in production):
//   BASE=http://127.0.0.1:3100 OUT=/some/dir node scripts/winter-duck-click-e2e.mjs
// Needs playwright-core (PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core) and Chrome (CHROME=/usr/bin/google-chrome).
//
// What it proves, as a real player at 1366x768:
//  1. A press that STRADDLES the DUCK! screen (mouse down on a speed button, the snowball arrives and the
//     screen re-renders, mouse up) still counts: it used to be lost when the buttons were re-created.
//  2. A press that straddles the DUCKED! screen (mouse down on a speed button, press D, mouse up) still counts.
//  3. 20 speed clicks during DUCK! and in the 500 ms after it: every one is sent, accepted (HTTP 200), and
//     shows LOCKED IN! on the button within 100 ms. The speed, steer and fork buttons stay the same DOM element.
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const BASE = process.env.BASE ?? "http://127.0.0.1:3100";
const OUT = process.env.OUT ?? "./duck-click-out";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHOICES = ["up", "hold", "down"];

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--disable-dev-shm-usage"] });
const result = { base: BASE, straddleDuck: [], straddleDucked: [], rapid: {}, sameElement: null, failures: [] };
const fail = (m) => result.failures.push(m);

const hostCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const host = await hostCtx.newPage();
await host.goto(`${BASE}/winter-games/board/host`);
await host.waitForSelector(".wb-hostbar");
const api = (page, path, body) =>
  page.evaluate(async ([path, body]) => {
    const r = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
    return { status: r.status, json: await r.json().catch(() => null) };
  }, [path, body]);
await api(host, "/api/winter-play", { active: "board" });
await api(host, "/api/winter-board/host", { action: "clear" });

const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const pl = await ctx.newPage();
const picks = [];
pl.on("response", async (res) => {
  if (res.request().method() === "POST" && res.url().includes("/api/winter-board/pick")) {
    let body = {};
    try { body = JSON.parse(res.request().postData() ?? "{}"); } catch {}
    picks.push({ t: Date.now(), status: res.status(), choice: body.choice, route: body.route, lane: body.lane });
  }
});
await pl.goto(`${BASE}/winter-games/play`);
await pl.waitForSelector("#wb-name");
await pl.fill("#wb-name", "Snow Fox");
await pl.click(".wb-btn-join");
await pl.waitForSelector(".wb-cockpit");
const botIds = [];
for (const n of ["Star Bright", "Frost Bear", "Holly Jay"]) botIds.push((await api(host, "/api/winter-board/join", { name: n })).json.playerId);
await host.click(".wb-btn-go");
const state = async () => (await api(pl, "/api/winter-board/state")).json;
const foxId = async () => (await state()).players.find((p) => p.name === "Snow Fox").id;
const fox = await foxId();

/** Wait for a live pick round with plenty of time left (the bots never pick, so it runs to its timer). */
async function liveRound(minLeftMs = 9000) {
  for (let i = 0; i < 200; i += 1) {
    const s = await state();
    if (s.phase === "pick" && s.roundEndsAt - Date.now() > minLeftMs && !s.throws.some((t) => !t.settled)) {
      await pl.waitForSelector(".wb-choices", { timeout: 5000 });
      return s;
    }
    await sleep(250);
  }
  throw new Error("no live round");
}
const throwAtFox = (what = "snowball") => api(host, "/api/winter-board/test", { what, targetId: fox });
const box = async (sel) => {
  const b = await pl.locator(sel).first().boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const pressed = (choice) => pl.evaluate((c) => document.querySelector(`.wb-choice-btn.is-${c}`)?.getAttribute("aria-pressed") === "true", choice);
const lockedTag = (choice) => pl.evaluate((c) => !!document.querySelector(`.wb-choice-btn.is-${c} .wb-picked-tag`), choice);
const waitMark = async (fn, ms = 400) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await fn()) return Date.now() - t0;
    await sleep(5);
  }
  return null;
};

// Mark the DOM nodes of the speed, steer and fork buttons so we can tell if any is re-created.
const mark = () => pl.evaluate(() => {
  document.querySelectorAll(".wb-choice-btn, .wb-steer-btn, .wb-fork-btn").forEach((el, i) => { el.dataset.mark = `m${i}`; });
});
const stillMarked = () => pl.evaluate(() => [...document.querySelectorAll(".wb-choice-btn, .wb-steer-btn, .wb-fork-btn")].every((el) => !!el.dataset.mark) && document.querySelectorAll(".wb-choice-btn").length === 3);

// 1. Press straddles the DUCK! screen.
for (let i = 0; i < 4; i += 1) {
  await liveRound();
  const choice = CHOICES[i % 3];
  const before = picks.length;
  const p = await box(`.wb-choice-btn.is-${choice}`);
  await pl.mouse.move(p.x, p.y);
  await pl.mouse.down();
  await throwAtFox();
  await pl.waitForSelector(".wb-duck-btn", { timeout: 6000 });
  await sleep(120);
  await pl.mouse.up();
  await sleep(700);
  const sent = picks.slice(before).filter((x) => x.choice === choice);
  const ok = sent.length >= 1 && sent.every((x) => x.status === 200);
  result.straddleDuck.push({ i, choice, sent: sent.length, ok, feedback: await pressed(choice) });
  if (!ok) fail(`straddle DUCK ${i}: click on ${choice} was lost (${sent.length} sent)`);
  await pl.keyboard.press("d");
  await sleep(1800);
}

// 2. Press straddles the DUCKED! screen (D pressed while the mouse is held on a speed button).
for (let i = 0; i < 4; i += 1) {
  await liveRound();
  await throwAtFox();
  await pl.waitForSelector(".wb-duck-btn", { timeout: 6000 });
  const choice = CHOICES[(i + 1) % 3];
  const before = picks.length;
  const sel = `.wb-choice-btn.is-${choice}`;
  const have = await pl.locator(sel).count();
  if (have) {
    const p = await box(sel);
    await pl.mouse.move(p.x, p.y);
    await pl.mouse.down();
    await pl.keyboard.press("d");
    await sleep(150);
    await pl.mouse.up();
    await sleep(700);
    const sent = picks.slice(before).filter((x) => x.choice === choice);
    const ok = sent.length >= 1 && sent.every((x) => x.status === 200);
    result.straddleDucked.push({ i, choice, sent: sent.length, ok });
    if (!ok) fail(`straddle DUCKED ${i}: click on ${choice} was lost (${sent.length} sent)`);
  } else {
    result.straddleDucked.push({ i, choice, sent: 0, ok: false, note: "speed buttons are not on screen during DUCK!" });
    fail(`straddle DUCKED ${i}: speed buttons are not on screen during DUCK!`);
    await pl.keyboard.press("d");
  }
  await sleep(1800);
}

// 3. 20 clicks during DUCK! and the 500 ms after it.
await liveRound(12000);
await mark();
await throwAtFox();
await pl.waitForSelector(".wb-duck-btn", { timeout: 6000 });
const before = picks.length;
const log = [];
let duckedAt = null;
const t0 = Date.now();
for (let n = 0; n < 20; n += 1) {
  const choice = CHOICES[n % 3];
  const sel = `.wb-choice-btn.is-${choice}`;
  const phaseNow = await pl.evaluate(() => (document.querySelector(".wb-duck-btn") ? "duck" : document.querySelector(".wb-dodged-title") ? "ducked" : "after"));
  if (n === 10) {
    await pl.keyboard.press("d"); // DUCK! on the keyboard, mid-burst
    duckedAt = Date.now();
  }
  let clicked = false;
  try {
    await pl.locator(sel).first().click({ timeout: 800 });
    clicked = true;
  } catch {
    log.push({ n, choice, phaseNow, clicked: false, note: "button not on screen" });
    continue;
  }
  const fb = await waitMark(async () => (await pressed(choice)) && (await lockedTag(choice)), 150);
  log.push({ n, choice, phaseNow, clicked, feedbackMs: fb, tMs: Date.now() - t0 });
  await sleep(duckedAt && Date.now() - duckedAt < 500 ? 25 : 120);
}
await sleep(900);
const sent = picks.slice(before);
const accepted = sent.filter((x) => x.status === 200).length;
const clicks = log.filter((l) => l.clicked).length;
const withFeedback = log.filter((l) => l.clicked && l.feedbackMs != null && l.feedbackMs <= 100).length;
result.rapid = { wanted: 20, clicks, sent: sent.length, accepted, withFeedbackWithin100ms: withFeedback, duckedAfterMs: duckedAt ? duckedAt - t0 : null, log };
if (clicks !== 20) fail(`only ${clicks} of 20 clicks could be made`);
if (sent.length < clicks) fail(`${clicks} clicks but only ${sent.length} requests sent`);
if (accepted !== sent.length) fail(`${sent.length - accepted} requests were not accepted`);
if (withFeedback !== clicks) fail(`${clicks - withFeedback} clicks had no feedback within 100 ms`);
result.sameElement = await stillMarked();
if (!result.sameElement) fail("the speed, steer or fork buttons were re-created across DUCK!");
await pl.screenshot({ path: `${OUT}/player-1366-after-rapid.png` });
result.pass = result.failures.length === 0;
fs.writeFileSync(`${OUT}/duck-click.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ pass: result.pass, failures: result.failures, straddleDuck: result.straddleDuck.map((x) => x.ok), straddleDucked: result.straddleDucked.map((x) => x.ok), rapid: { ...result.rapid, log: undefined }, sameElement: result.sameElement }, null, 2));
await browser.close();
process.exit(result.pass ? 0 : 1);

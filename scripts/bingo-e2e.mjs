// End-to-end check against a running dev server (in-memory store, no Redis):
// FALL_FEST_HOST_CODE=test-host-code npm run dev -- --port 3200
// BINGO_BASE_URL=http://127.0.0.1:3200 FALL_FEST_HOST_CODE=test-host-code node scripts/bingo-e2e.mjs
//
// Removes its test players at the end, and resets called words at the end.

const BASE = process.env.BINGO_BASE_URL ?? "http://127.0.0.1:3200";
const CODE = process.env.FALL_FEST_HOST_CODE ?? "test-host-code";

const CLUE_CANARY = "Double, double, toil and trouble";
const NOT_YET = "Not quite yet: one of those hasn't been called.";
const CONFIRMED = "Bingo confirmed! Shout it in Webex!";

const playerIds = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(path, { method = "GET", body, code } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(code ? { "x-fall-fest-host-code": code } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return {
    status: response.status,
    data,
    cache: response.headers.get("cache-control"),
    robots: response.headers.get("x-robots-tag"),
  };
}

function cardWords(view) {
  return view.you.cells.filter((cell) => !cell.free).map((cell) => cell.word);
}

function assertCard(view, pool) {
  assert(view.you.cells.length === 25, "card size");
  const center = view.you.cells[12];
  assert(center.free === true && center.word == null && center.marked === true, "FREE center");
  const words = cardWords(view);
  assert(words.length === 24, `expected 24 words, got ${words.length}`);
  assert(new Set(words).size === 24, "card repeated a word");
  for (const word of words) assert(pool.has(word), `word outside the pool: ${word}`);
  assert(view.you.cells.every((cell, index) => (index === 12 ? cell.free : !cell.free)), "FREE was not only the center");
}

function walk(value, path, bannedKeys) {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => walk(entry, `${path}[${index}]`, bannedKeys));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, entry] of Object.entries(value)) {
    assert(!bannedKeys.has(key), `player payload key ${key} at ${path}`);
    walk(entry, `${path}.${key}`, bannedKeys);
  }
}

function assertNoLeak(payload, clues, pool, onCard) {
  const json = JSON.stringify(payload);
  assert(!json.includes(CLUE_CANARY), "clue canary leaked");
  for (const clue of clues) assert(!json.includes(clue), `clue leaked: ${clue}`);
  walk(payload, "root", new Set(["clue", "calledAt", "called", "words", "winners", "failedClaims"]));
  for (const word of pool) {
    if (!onCard.has(word)) assert(!json.includes(`"${word}"`), `off-card word leaked: ${word}`);
  }
}

async function hostGet() {
  const result = await api("/api/bingo/host", { code: CODE });
  assert(result.status === 200, `host get ${result.status} ${JSON.stringify(result.data)}`);
  return result.data;
}

async function callWords(words) {
  let view = await hostGet();
  for (const word of words) {
    const entry = view.words.find((item) => item.word === word);
    assert(entry, `host list missing ${word}`);
    const result = await api("/api/bingo/host", {
      method: "POST",
      body: { action: "call", wordId: entry.id },
      code: CODE,
    });
    assert(result.status === 200, `call ${word} ${result.status} ${result.data?.error ?? ""}`);
    view = result.data.view;
  }
  return view;
}

async function pageText(path) {
  const response = await fetch(`${BASE}${path}`, { cache: "no-store" });
  assert(response.status === 200, `${path} status ${response.status}`);
  return response.text();
}

async function assertCluesStayOnTheServer(path) {
  const html = await pageText(path);
  assert(!html.includes(CLUE_CANARY), `${path} html contains a clue`);
  assert(!html.includes(CODE), `${path} contains the host code`);
  const srcs = new Set();
  for (const match of html.matchAll(/(?:src|href)="([^"]+\.js)"/g)) srcs.add(match[1]);
  for (const src of srcs) {
    const url = new URL(src, BASE).href;
    const js = await fetch(url, { cache: "no-store" }).then((response) => response.text());
    assert(!js.includes(CLUE_CANARY), `${src} contains a clue`);
  }
}

async function removeTestPlayers() {
  for (const playerId of playerIds) {
    const result = await api("/api/bingo/leave", { method: "POST", body: { playerId } });
    if (result.status !== 200 && result.status !== 400) {
      throw new Error(`could not remove ${playerId}: ${result.status} ${JSON.stringify(result.data)}`);
    }
  }
  const cleared = await api("/api/bingo/host", {
    method: "POST",
    body: { action: "clear-called" },
    code: CODE,
  });
  assert(cleared.status === 200, `clear-called ${cleared.status} ${JSON.stringify(cleared.data)}`);
  const host = await hostGet();
  assert(host.playerCount === 0, `players left behind: ${host.playerCount}`);
  assert(host.calledCount === 0, `called words left behind: ${host.calledCount}`);
}

async function main() {
  const home = await pageText("/");
  assert(!home.includes('href="/bingo"') && !home.includes('href="/fall-fest"'), "homepage links to the party pages");

  for (const path of ["/bingo", "/bingo/host", "/fall-fest", "/fall-fest/host"]) {
    const html = await pageText(path);
    assert(/noindex/i.test(html) && /nofollow/i.test(html), `${path} robots missing`);
  }
  const hostHtml = await pageText("/fall-fest/host");
  assert(!hostHtml.includes("/bingo/host"), "host hub leaked a host link before the code");
  assert(!hostHtml.includes("/monster-doodles/host"), "host hub leaked a host link before the code");
  assert(!hostHtml.includes("/fall-trivia/host"), "host hub leaked a host link before the code");
  await assertCluesStayOnTheServer("/bingo");

  const wrong = await api("/api/bingo/host", { method: "POST", body: { action: "call", wordId: 0 }, code: "nope" });
  assert(wrong.status === 401, `wrong code status ${wrong.status}`);
  assert(wrong.data?.error?.includes("doesn't match"), wrong.data?.error ?? "missing error");
  assert(wrong.robots?.includes("noindex"), "robots header missing");

  const missing = await api("/api/bingo/host", { method: "POST", body: { action: "reset" } });
  assert(missing.status === 401, `missing code status ${missing.status}`);

  const reset = await api("/api/bingo/host", { method: "POST", body: { action: "reset" }, code: CODE });
  assert(reset.status === 200, `reset ${reset.status} ${JSON.stringify(reset.data)}`);
  assert(reset.data.view.playerCount === 0, "reset kept players");

  const ada = await api("/api/bingo/join", { method: "POST", body: { name: "  Ada  " } });
  const bea = await api("/api/bingo/join", { method: "POST", body: { name: "Bea" } });
  const cy = await api("/api/bingo/join", { method: "POST", body: { name: "Cy" } });
  assert(ada.status === 200 && bea.status === 200 && cy.status === 200, "joins failed");
  for (const joined of [ada, bea, cy]) playerIds.push(joined.data.playerId);
  assert(ada.data.view.you.name === "Ada", "name was not trimmed");

  const dup = await api("/api/bingo/join", { method: "POST", body: { name: "ada" } });
  assert(dup.status === 409, `duplicate status ${dup.status}`);
  assert(dup.data.error.includes("already grabbed"), dup.data.error);

  const longName = await api("/api/bingo/join", { method: "POST", body: { name: "x".repeat(21) } });
  assert(longName.status === 400, `long name ${longName.status}`);

  const host = await hostGet();
  assert(host.words.length === 35, `pool ${host.words.length}`);
  assert(host.playerCount === 3, `count ${host.playerCount}`);
  assert(host.words.every((word) => typeof word.clue === "string" && word.clue.length > 0), "host clues missing");
  const pool = new Set(host.words.map((word) => word.word));
  const clues = host.words.map((word) => word.clue);
  assert(clues.some((clue) => clue.includes(CLUE_CANARY)), "canary clue missing from host");

  for (const joined of [ada, bea, cy]) assertCard(joined.data.view, pool);
  const signatures = [ada, bea, cy].map((joined) => cardWords(joined.data.view).join("|"));
  assert(new Set(signatures).size === 3, "cards were not distinct");

  const adaState = await api(`/api/bingo/state?playerId=${ada.data.playerId}`);
  assert(adaState.cache?.includes("no-store"), adaState.cache ?? "no cache header");
  assertNoLeak(ada.data, clues, pool, new Set(cardWords(ada.data.view)));
  assertNoLeak(adaState.data, clues, pool, new Set(cardWords(adaState.data)));
  assertNoLeak(bea.data, clues, pool, new Set(cardWords(bea.data.view)));
  assert(!JSON.stringify(adaState.data).includes(bea.data.playerId), "other player id leaked");

  const markIndex = adaState.data.you.cells.findIndex((cell) => !cell.free);
  const marked = await api("/api/bingo/mark", {
    method: "POST",
    body: { playerId: ada.data.playerId, index: markIndex, marked: true },
  });
  assert(marked.status === 200 && marked.data.view.you.cells[markIndex].marked === true, "mark failed");
  const reloaded = await api(`/api/bingo/state?playerId=${ada.data.playerId}`);
  assert(reloaded.data.you.cells[markIndex].marked === true, "mark did not survive reload");
  assertNoLeak(reloaded.data, clues, pool, new Set(cardWords(reloaded.data)));

  const resume = await api("/api/bingo/join", {
    method: "POST",
    body: { name: "Ada", playerId: ada.data.playerId },
  });
  assert(resume.status === 200, `resume ${resume.status} ${resume.data?.error ?? ""}`);
  assert(resume.data.view.playerCount === 3, "resume created another player");
  assert(cardWords(resume.data.view).join("|") === cardWords(ada.data.view).join("|"), "resume dealt a new card");
  assert(resume.data.view.you.cells[markIndex].marked === true, "resume lost the mark");

  const cyMarks = [10, 11, 13, 14];
  for (const index of cyMarks) {
    const result = await api("/api/bingo/mark", {
      method: "POST",
      body: { playerId: cy.data.playerId, index, marked: true },
    });
    assert(result.status === 200, `cy mark ${index} ${result.status}`);
  }
  const cyReady = await api(`/api/bingo/state?playerId=${cy.data.playerId}`);
  assert(cyReady.data.you.lineReady === true, "FREE square did not complete the line");
  assert(cyReady.data.you.bingo == null, "cy was marked as a winner");

  const beaRow = bea.data.view.you.cells.slice(0, 5).map((cell) => cell.word);
  for (const index of [0, 1, 2, 3, 4]) {
    const result = await api("/api/bingo/mark", {
      method: "POST",
      body: { playerId: bea.data.playerId, index, marked: true },
    });
    assert(result.status === 200, `bea mark ${result.status}`);
  }
  const falseClaim = await api("/api/bingo/claim", { method: "POST", body: { playerId: bea.data.playerId } });
  assert(falseClaim.status === 200, `false claim status ${falseClaim.status} ${falseClaim.data?.error ?? ""}`);
  assert(falseClaim.data.confirmed === false, "false claim was confirmed");
  assert(falseClaim.data.message === NOT_YET, falseClaim.data.message);
  assertNoLeak(falseClaim.data, clues, pool, new Set(cardWords(falseClaim.data.view)));
  const afterFalse = await hostGet();
  assert(afterFalse.winners.length === 0, "false claim became a winner");
  assert(afterFalse.failedClaims.length === 1, `failed claims ${afterFalse.failedClaims.length}`);
  assert(afterFalse.failedClaims[0].name === "Bea", afterFalse.failedClaims[0].name);
  assert(afterFalse.failedClaims[0].line === "Row 1", afterFalse.failedClaims[0].line);

  await callWords(beaRow);
  const beaWin = await api("/api/bingo/claim", { method: "POST", body: { playerId: bea.data.playerId } });
  assert(beaWin.status === 200 && beaWin.data.confirmed === true, `bea bingo ${beaWin.status} ${beaWin.data?.message}`);
  assert(beaWin.data.message === CONFIRMED, beaWin.data.message);

  const adaRow = ada.data.view.you.cells.slice(0, 5).map((cell) => cell.word);
  for (const index of [0, 1, 2, 3, 4]) {
    const result = await api("/api/bingo/mark", {
      method: "POST",
      body: { playerId: ada.data.playerId, index, marked: true },
    });
    assert(result.status === 200, `ada row mark ${result.status}`);
  }
  await callWords(adaRow);
  const adaWin = await api("/api/bingo/claim", { method: "POST", body: { playerId: ada.data.playerId } });
  assert(adaWin.status === 200 && adaWin.data.confirmed === true, `ada bingo ${adaWin.data?.message}`);
  assert(adaWin.data.message === CONFIRMED, adaWin.data.message);

  const again = await api("/api/bingo/claim", { method: "POST", body: { playerId: bea.data.playerId } });
  assert(again.data.confirmed === true && again.data.message === CONFIRMED, "repeat bingo changed the message");

  const winners = await hostGet();
  assert(winners.winners.length === 2, `winner count ${winners.winners.length}`);
  assert(winners.winners[0].name === "Bea" && winners.winners[0].line === "Row 1", JSON.stringify(winners.winners[0]));
  assert(winners.winners[1].name === "Ada" && winners.winners[1].line === "Row 1", JSON.stringify(winners.winners[1]));
  assert(winners.winners[0].at <= winners.winners[1].at, "winners were not in time order");
  assert(winners.failedClaims.length === 1, "failed claim disappeared");
  assert(winners.playerCount === 3, `players ${winners.playerCount}`);

  const calledWord = winners.words.find((word) => word.calledAt != null);
  assert(calledWord, "nothing was called");
  const undone = await api("/api/bingo/host", {
    method: "POST",
    body: { action: "uncall", wordId: calledWord.id },
    code: CODE,
  });
  assert(undone.status === 200, `undo ${undone.status} ${undone.data?.error ?? ""}`);
  const afterUndo = undone.data.view.words.find((word) => word.id === calledWord.id);
  assert(afterUndo.calledAt == null, "undo left the word called");
  assert(undone.data.view.winners.length === 2, "undo removed a confirmed bingo");

  const cleared = await api("/api/bingo/host", { method: "POST", body: { action: "reset" }, code: CODE });
  assert(cleared.status === 200, `final reset ${cleared.status}`);
  assert(cleared.data.view.playerCount === 0, "reset kept players");
  assert(cleared.data.view.calledCount === 0, "reset kept called words");
  assert(cleared.data.view.winners.length === 0 && cleared.data.view.failedClaims.length === 0, "reset kept claims");
  const gone = await api(`/api/bingo/state?playerId=${ada.data.playerId}`);
  assert(gone.data.you == null, "reset left Ada's card");

  console.log("bingo http game passed");
  console.log({ players: 3, winners: ["Bea", "Ada"], freeCenter: true });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await removeTestPlayers();
    } catch (error) {
      console.error(error);
      process.exitCode = 1;
    }
  });

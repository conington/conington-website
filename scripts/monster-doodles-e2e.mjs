// End-to-end check against a running dev server (in-memory store, no Redis):
// DOODLE_HOST_CODE=test-host-code TRIVIA_HOST_CODE=test-host-code npm run dev -- --port 3200
// DOODLE_HOST_CODE=test-host-code node scripts/monster-doodles-e2e.mjs
//
// The drawing clock is 120 seconds. This script waits it out.
// It removes its test players before exiting.

const BASE = process.env.DOODLE_BASE_URL ?? "http://127.0.0.1:3200";
const CODE = process.env.DOODLE_HOST_CODE ?? "test-host-code";

const playerIds = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(path, { method = "GET", body, code } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(code ? { "x-doodle-host-code": code } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  const type = response.headers.get("content-type") ?? "";
  let data = null;
  if (type.includes("json")) {
    try {
      data = JSON.parse(buffer.toString("utf8"));
    } catch {
      data = null;
    }
  }
  return {
    status: response.status,
    data,
    buffer,
    type,
    cache: response.headers.get("cache-control"),
    robots: response.headers.get("x-robots-tag"),
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function tinyJpeg() {
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

function hugeJpeg() {
  const bytes = Buffer.alloc(150 * 1024 + 32, 0x11);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

async function join(name) {
  const result = await api("/api/monster-doodles/join", { method: "POST", body: { name } });
  if (result.status === 200 && result.data?.playerId) playerIds.push(result.data.playerId);
  return result;
}

async function removeTestPlayers() {
  await api("/api/monster-doodles/host", { method: "POST", body: { action: "reset" }, code: CODE });
  for (const playerId of playerIds) {
    const result = await api("/api/monster-doodles/leave", { method: "POST", body: { playerId } });
    if (result.status !== 200 && result.status !== 400) {
      throw new Error(`could not remove ${playerId}: ${result.status} ${JSON.stringify(result.data)}`);
    }
  }
  const state = await api("/api/monster-doodles/state");
  assert(state.data?.playerCount === 0, `players left behind: ${state.data?.playerCount}`);
  assert(state.data?.spectatorCount === 0, `spectators left behind: ${state.data?.spectatorCount}`);
}

async function main() {
  const home = await fetch(`${BASE}/`, { cache: "no-store" }).then((response) => response.text());
  assert(!home.includes("/monster-doodles"), "homepage links to the game");
  assert(!home.includes("Monster Doodles"), "homepage names the game");

  const page = await fetch(`${BASE}/monster-doodles`, { cache: "no-store" }).then((response) => response.text());
  const hostPage = await fetch(`${BASE}/monster-doodles/host`, { cache: "no-store" }).then((response) => response.text());
  assert(page.toLowerCase().includes("noindex") && page.toLowerCase().includes("nofollow"), "player robots missing");
  assert(hostPage.toLowerCase().includes("noindex") && hostPage.toLowerCase().includes("nofollow"), "host robots missing");
  assert(page.includes("Monster Doodles"), "title missing");
  assert(!page.includes(CODE) && !hostPage.includes(CODE), "host code leaked into HTML");

  const wrong = await api("/api/monster-doodles/host", { method: "POST", body: { action: "start" }, code: "nope" });
  assert(wrong.status === 401, `wrong code status ${wrong.status}`);
  assert(wrong.data?.error?.includes("doesn't match"), wrong.data?.error ?? "missing error");
  assert(wrong.robots?.includes("noindex"), "robots header missing");

  const missing = await api("/api/monster-doodles/host", { method: "POST", body: { action: "reset" } });
  assert(missing.status === 401, `missing code status ${missing.status}`);

  const reset = await api("/api/monster-doodles/host", { method: "POST", body: { action: "reset" }, code: CODE });
  assert(reset.status === 200, `reset ${reset.status} ${JSON.stringify(reset.data)}`);
  assert(reset.data.view.phase === "lobby", reset.data.view.phase);

  const ada = await join("  Ada  ");
  const bea = await join("Bea");
  const cy = await join("Cy");
  const dee = await join("Dee");
  assert(ada.status === 200 && bea.status === 200 && cy.status === 200 && dee.status === 200, "joins failed");
  assert(ada.data.view.you.name === "Ada", "name was not trimmed");
  assert(ada.data.view.you.role === "player", ada.data.view.you.role);
  const dup = await join("ada");
  assert(dup.status === 409, `duplicate status ${dup.status}`);
  assert(dup.data.error.includes("already grabbed"), dup.data.error);
  const longName = await join("x".repeat(21));
  assert(longName.status === 400, `long name ${longName.status}`);

  const lobby = await api(`/api/monster-doodles/state?playerId=${ada.data.playerId}`);
  assert(lobby.cache?.includes("no-store"), lobby.cache ?? "no cache header");
  assert(lobby.data.phase === "lobby", lobby.data.phase);
  assert(lobby.data.prompt === "A ghost on holiday", lobby.data.prompt);
  assert(lobby.data.playerCount === 4, `count ${lobby.data.playerCount}`);
  assert(!JSON.stringify(lobby.data).includes("data:image"), "image data in state");
  assert(!JSON.stringify(lobby.data).includes(bea.data.playerId), "other player id leaked");

  const startWrong = await api("/api/monster-doodles/host", {
    method: "POST",
    body: { action: "start" },
    code: "still-wrong",
  });
  assert(startWrong.status === 401, "wrong code started the game");
  const stillLobby = await api("/api/monster-doodles/state");
  assert(stillLobby.data.phase === "lobby", "phase changed without a valid host code");

  const start = await api("/api/monster-doodles/host", { method: "POST", body: { action: "start" }, code: CODE });
  assert(start.status === 200 && start.data.view.phase === "drawing", "start failed");
  assert(start.data.view.durationMs === 120000, `duration ${start.data.view.durationMs}`);
  assert(start.data.view.graceMs === 5000, `grace ${start.data.view.graceMs}`);

  const eve = await join("Eve");
  assert(eve.status === 200 && eve.data.view.you.role === "spectator", `eve role ${eve.data?.view?.you?.role}`);
  const eveDraw = await api("/api/monster-doodles/drawing", {
    method: "POST",
    body: { playerId: eve.data.playerId, image: tinyJpeg() },
  });
  assert(eveDraw.status === 403, `spectator draw ${eveDraw.status} ${eveDraw.data?.error}`);
  assert(eveDraw.data.error.includes("next game"), eveDraw.data.error);

  const early = await api("/api/monster-doodles/drawing", {
    method: "POST",
    body: { playerId: ada.data.playerId, image: tinyJpeg() },
  });
  assert(early.status === 200 && early.data.view.you.submitted === true, `ada draw ${early.status} ${early.data?.error}`);
  const adaDrawingId = early.data.view.you.drawingId;
  assert(adaDrawingId, "drawing id missing");
  const again = await api("/api/monster-doodles/drawing", {
    method: "POST",
    body: { playerId: ada.data.playerId, image: tinyJpeg() },
  });
  assert(again.status === 409, `second drawing ${again.status}`);

  const tooBig = await api("/api/monster-doodles/drawing", {
    method: "POST",
    body: { playerId: bea.data.playerId, image: hugeJpeg() },
  });
  assert(tooBig.status === 413, `oversize status ${tooBig.status} ${tooBig.data?.error}`);
  assert(tooBig.data.error.toLowerCase().includes("too big"), tooBig.data.error);

  const deeDraw = await api("/api/monster-doodles/drawing", {
    method: "POST",
    body: { playerId: dee.data.playerId, image: tinyJpeg() },
  });
  assert(deeDraw.status === 200, `dee draw ${deeDraw.status} ${deeDraw.data?.error}`);

  const hiddenImage = await api(`/api/monster-doodles/image?id=${adaDrawingId}`);
  assert(hiddenImage.status === 404, `image served during drawing ${hiddenImage.status}`);
  const during = await api(`/api/monster-doodles/state?playerId=${ada.data.playerId}`);
  assert(during.data.gallery == null, "gallery leaked during drawing");
  assert(!JSON.stringify(during.data).includes("base64"), "image payload in poll");

  const startedAt = start.data.view.drawingStartedAt;
  const closesAt = startedAt + start.data.view.durationMs + start.data.view.graceMs;
  let offset = start.data.view.serverNow - Date.now();
  // Inside the grace window: the clock has hit zero, uploads are still accepted.
  const inGrace = startedAt + start.data.view.durationMs + 1500;
  await sleep(Math.max(0, inGrace - (Date.now() + offset)));
  const auto = await api("/api/monster-doodles/drawing", {
    method: "POST",
    body: { playerId: bea.data.playerId, image: tinyJpeg() },
  });
  assert(auto.status === 200, `timer-end submit ${auto.status} ${auto.data?.error}`);
  offset = auto.data.view.serverNow - Date.now();
  await sleep(Math.max(0, closesAt - (Date.now() + offset) + 600));
  const late = await api("/api/monster-doodles/drawing", {
    method: "POST",
    body: { playerId: cy.data.playerId, image: tinyJpeg() },
  });
  assert(late.status === 400, `late drawing status ${late.status} ${late.data?.error}`);
  assert(late.data.error.includes("Time's up"), late.data.error);

  const voting = await api("/api/monster-doodles/host", { method: "POST", body: { action: "next" }, code: CODE });
  assert(voting.status === 200 && voting.data.view.phase === "voting", voting.data?.error ?? "next to voting failed");
  assert(voting.data.view.drawingCount === 3, `gallery count ${voting.data.view.drawingCount}`);
  assert(voting.data.view.gallery?.length === 3, "blank or missing doodle entered the gallery");
  assert(voting.data.view.gallery.every((card) => card.artist == null), "artist leaked before results");
  assert(!JSON.stringify(voting.data.view.gallery).includes("Ada"), "name leaked onto a card");
  assert(JSON.stringify(voting.data).length < 8000, "polling payload included too much");

  const adaView = await api(`/api/monster-doodles/state?playerId=${ada.data.playerId}`);
  const beaView = await api(`/api/monster-doodles/state?playerId=${bea.data.playerId}`);
  const own = adaView.data.gallery.find((card) => card.isYours);
  const beaDrawingId = beaView.data.you.drawingId;
  assert(own && beaDrawingId, "gallery cards missing");
  const selfVote = await api("/api/monster-doodles/vote", {
    method: "POST",
    body: { playerId: ada.data.playerId, drawingId: own.drawingId },
  });
  assert(selfVote.status === 400, `self vote ${selfVote.status} ${selfVote.data?.error}`);
  assert(selfVote.data.error.includes("your own"), selfVote.data.error);
  const adaVote = await api("/api/monster-doodles/vote", {
    method: "POST",
    body: { playerId: ada.data.playerId, drawingId: beaDrawingId },
  });
  assert(adaVote.status === 200, `ada vote ${adaVote.status} ${adaVote.data?.error}`);
  const secondVote = await api("/api/monster-doodles/vote", {
    method: "POST",
    body: { playerId: ada.data.playerId, drawingId: beaDrawingId },
  });
  assert(secondVote.status === 409, `second vote ${secondVote.status}`);

  const adaCard = beaView.data.gallery.find((card) => card.drawingId === adaDrawingId);
  assert(adaCard && adaCard.isYours === false, "bea saw ada's card as her own");
  const beaVote = await api("/api/monster-doodles/vote", {
    method: "POST",
    body: { playerId: bea.data.playerId, drawingId: adaDrawingId },
  });
  assert(beaVote.status === 200, `bea vote ${beaVote.status}`);
  const cyVote = await api("/api/monster-doodles/vote", {
    method: "POST",
    body: { playerId: cy.data.playerId, drawingId: adaDrawingId },
  });
  assert(cyVote.status === 200, `cy vote ${cyVote.status} ${cyVote.data?.error}`);
  const eveVote = await api("/api/monster-doodles/vote", {
    method: "POST",
    body: { playerId: eve.data.playerId, drawingId: adaDrawingId },
  });
  assert(eveVote.status === 403, `spectator vote ${eveVote.status}`);

  const image = await api(`/api/monster-doodles/image?id=${adaDrawingId}`);
  assert(image.status === 200, `image status ${image.status}`);
  assert(image.type.includes("image/jpeg"), image.type);
  assert(image.buffer[0] === 0xff && image.buffer[1] === 0xd8, "image bytes were not the jpeg");
  assert(image.robots?.includes("noindex"), "image robots missing");

  const revealWrong = await api("/api/monster-doodles/host", {
    method: "POST",
    body: { action: "reveal" },
    code: "nope",
  });
  assert(revealWrong.status === 401, "reveal accepted a bad code");
  const stillVoting = await api("/api/monster-doodles/host", { code: CODE });
  assert(stillVoting.data.phase === "voting", "bad code revealed results");
  assert(stillVoting.data.voteCount === 3, `votes ${stillVoting.data.voteCount}`);

  const results = await api("/api/monster-doodles/host", { method: "POST", body: { action: "reveal" }, code: CODE });
  assert(results.status === 200 && results.data.view.phase === "results", results.data?.error ?? "reveal failed");
  assert(results.data.view.winners?.length === 1, "expected a single winner");
  assert(results.data.view.winners[0].artist === "Ada", results.data.view.winners[0].artist);
  assert(results.data.view.winners[0].votes === 2, `winner votes ${results.data.view.winners[0].votes}`);
  assert(results.data.view.winners[0].points === 200, `winner points ${results.data.view.winners[0].points}`);
  const scores = Object.fromEntries(results.data.view.players.map((player) => [player.name, player]));
  assert(scores.Ada.score === 200, `ada score ${scores.Ada.score}`);
  assert(scores.Bea.score === 100, `bea score ${scores.Bea.score}`);
  assert(scores.Cy.score === 0 && scores.Dee.score === 0, "non-winners scored");
  assert(scores.Eve.spectator === true && scores.Eve.score === 0, "spectator scored");
  assert(scores.Dee.voted === false, "dee was marked as having voted");

  const podium = await api("/api/monster-doodles/host", { method: "POST", body: { action: "next" }, code: CODE });
  assert(podium.status === 200 && podium.data.view.phase === "podium", podium.data?.error ?? "podium failed");
  const places = podium.data.view.podium.places;
  const everyone = podium.data.view.podium.everyone;
  assert(places[0].name === "Ada" && places[0].rank === 1, "first place");
  assert(places[1].name === "Bea" && places[1].rank === 2, "second place");
  assert(places.filter((place) => place.rank === 3).length === 2, "third-place tie missing");
  assert(everyone.length === 4, `ranking length ${everyone.length}`);
  assert(!everyone.some((place) => place.name === "Eve"), "spectator landed on the podium");

  const cleared = await api("/api/monster-doodles/host", { method: "POST", body: { action: "reset" }, code: CODE });
  assert(cleared.data.view.phase === "lobby", "reset phase");
  assert(cleared.data.view.playerCount === 0, `reset kept players ${cleared.data.view.playerCount}`);
  assert(cleared.data.view.drawingCount === 0 && cleared.data.view.voteCount === 0, "reset kept round data");
  const after = await api(`/api/monster-doodles/image?id=${adaDrawingId}`);
  assert(after.status === 404, "image survived the reset");

  const returned = await join("Eve");
  assert(returned.status === 200 && returned.data.view.you.role === "player", "rejoin after reset was not a player");

  console.log("monster doodles http game passed");
  console.log({
    ada: scores.Ada.score,
    bea: scores.Bea.score,
    votes: 3,
    nonVoter: "Dee",
  });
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

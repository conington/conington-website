// End-to-end check against a running dev server:
// TRIVIA_HOST_CODE=test-host-code npm run dev
// node scripts/fall-trivia-e2e.mjs

const BASE = process.env.TRIVIA_BASE_URL ?? "http://127.0.0.1:3200";
const CODE = process.env.TRIVIA_HOST_CODE ?? "test-host-code";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(path, { method = "GET", body, code } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(code ? { "x-trivia-host-code": code } : {}),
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
  return { status: response.status, data, cache: response.headers.get("cache-control") };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hidden(payload, forbidden) {
  const json = JSON.stringify(payload);
  for (const text of forbidden) {
    assert(!json.includes(text), `leaked ${text}`);
  }
  assert(!json.includes("correctIndex"), "correctIndex leaked");
  assert(!json.includes('"correct":true'), "correct flag leaked");
  assert(!json.includes('"correct":false'), "correct flag leaked");
}

async function main() {
  const wrong = await api("/api/fall-trivia/host", { method: "POST", body: { action: "start" }, code: "nope" });
  assert(wrong.status === 401, `wrong code status ${wrong.status}`);
  assert(wrong.data?.error?.includes("doesn't match"), wrong.data?.error ?? "missing error");

  const missing = await api("/api/fall-trivia/host", { method: "POST", body: { action: "reset" } });
  assert(missing.status === 401, `missing code status ${missing.status}`);

  const reset = await api("/api/fall-trivia/host", { method: "POST", body: { action: "reset" }, code: CODE });
  assert(reset.status === 200, `reset ${reset.status} ${JSON.stringify(reset.data)}`);

  const ada = await api("/api/fall-trivia/join", { method: "POST", body: { name: "  Ada  " } });
  const bea = await api("/api/fall-trivia/join", { method: "POST", body: { name: "Bea" } });
  const cy = await api("/api/fall-trivia/join", { method: "POST", body: { name: "Cy" } });
  assert(ada.status === 200 && bea.status === 200 && cy.status === 200, "joins failed");
  const dup = await api("/api/fall-trivia/join", { method: "POST", body: { name: "ada" } });
  assert(dup.status === 409, `duplicate status ${dup.status}`);
  assert(dup.data.error.includes("already grabbed"), dup.data.error);
  const longName = await api("/api/fall-trivia/join", { method: "POST", body: { name: "x".repeat(21) } });
  assert(longName.status === 400, `long name ${longName.status}`);

  const lobby = await api(`/api/fall-trivia/state?playerId=${ada.data.playerId}`);
  assert(lobby.cache?.includes("no-store"), lobby.cache ?? "no cache header");
  assert(lobby.data.phase === "lobby", lobby.data.phase);
  assert(lobby.data.playerCount === 3, `count ${lobby.data.playerCount}`);
  assert(!JSON.stringify(lobby.data).includes(bea.data.playerId), "other player id leaked");

  const startWrong = await api("/api/fall-trivia/host", {
    method: "POST",
    body: { action: "start" },
    code: "still-wrong",
  });
  assert(startWrong.status === 401, "wrong code started the game");
  const stillLobby = await api("/api/fall-trivia/state");
  assert(stillLobby.data.phase === "lobby", "phase changed without a valid host code");

  const start = await api("/api/fall-trivia/host", { method: "POST", body: { action: "start" }, code: CODE });
  assert(start.status === 200 && start.data.view.phase === "question", "start failed");
  assert(start.data.view.questionNumber === 1, "not question 1");

  const q1 = await api(`/api/fall-trivia/state?playerId=${ada.data.playerId}`);
  hidden(q1.data, ["Captain Kirk", "correctIndex"]);
  assert(q1.data.question.options[0] === "Halloween", "option order changed");
  assert(q1.data.question.options.join("|") === "Halloween|The Fog|Christine|Friday the 13th", "Q1 options");

  const adaAnswer = await api("/api/fall-trivia/answer", {
    method: "POST",
    body: { playerId: ada.data.playerId, optionIndex: 0 },
  });
  assert(adaAnswer.status === 200, `ada answer ${adaAnswer.status} ${adaAnswer.data?.error}`);
  hidden(adaAnswer.data.view, ["Captain Kirk"]);
  const again = await api("/api/fall-trivia/answer", {
    method: "POST",
    body: { playerId: ada.data.playerId, optionIndex: 1 },
  });
  assert(again.status === 409, `second answer ${again.status}`);

  const cyWrong = await api("/api/fall-trivia/answer", {
    method: "POST",
    body: { playerId: cy.data.playerId, optionIndex: 1 },
  });
  assert(cyWrong.status === 200, "cy answer failed");

  await sleep(3000);
  const beaAnswer = await api("/api/fall-trivia/answer", {
    method: "POST",
    body: { playerId: bea.data.playerId, optionIndex: 0 },
  });
  assert(beaAnswer.status === 200, "bea answer failed");

  const reveal = await api("/api/fall-trivia/host", { method: "POST", body: { action: "reveal" }, code: CODE });
  assert(reveal.status === 200 && reveal.data.view.phase === "reveal", "reveal failed");
  const scores = Object.fromEntries(reveal.data.view.players.map((player) => [player.name, player]));
  assert(scores.Ada.points > scores.Bea.points, `speed bonus Ada ${scores.Ada.points} Bea ${scores.Bea.points}`);
  assert(scores.Ada.points <= 1000 && scores.Ada.points >= 900, `Ada points ${scores.Ada.points}`);
  assert(scores.Bea.points >= 500 && scores.Bea.points < scores.Ada.points, `Bea points ${scores.Bea.points}`);
  assert(scores.Cy.points === 0, `Cy points ${scores.Cy.points}`);
  const revealed = await api(`/api/fall-trivia/state?playerId=${ada.data.playerId}`);
  assert(revealed.data.reveal.correctIndex === 0, "wrong reveal index");
  assert(revealed.data.reveal.funFact.includes("Captain Kirk"), "fun fact missing");
  assert(revealed.data.you.correct === true, "ada should be correct");
  assert(revealed.data.you.speedBonus > 0, "speed bonus missing");

  // Question 2: Cy answers only after the clock runs out.
  const next = await api("/api/fall-trivia/host", { method: "POST", body: { action: "next" }, code: CODE });
  assert(next.status === 200 && next.data.view.questionNumber === 2, "next failed");
  hidden(next.data.view, ["Jason Marsden"]);
  await api("/api/fall-trivia/answer", { method: "POST", body: { playerId: ada.data.playerId, optionIndex: 1 } });
  await api("/api/fall-trivia/answer", { method: "POST", body: { playerId: bea.data.playerId, optionIndex: 1 } });
  const beforeLate = (await api("/api/fall-trivia/host", { code: CODE })).data.players.find((player) => player.name === "Cy").score;
  await sleep(21_000);
  const late = await api("/api/fall-trivia/answer", {
    method: "POST",
    body: { playerId: cy.data.playerId, optionIndex: 1 },
  });
  assert(late.status === 400, `late answer status ${late.status} ${late.data?.error}`);
  assert(late.data.error.includes("Time's up"), late.data.error);
  const q2 = await api("/api/fall-trivia/host", { method: "POST", body: { action: "reveal" }, code: CODE });
  const cyAfter = q2.data.view.players.find((player) => player.name === "Cy");
  assert(cyAfter.score === beforeLate, `late answer scored ${cyAfter.score} vs ${beforeLate}`);
  assert(cyAfter.points === 0, "late answer awarded points");

  let host = q2.data.view;
  while (host.questionNumber < 9 || host.phase === "reveal" && host.questionNumber < 9) {
    if (host.phase === "reveal" && host.questionNumber === 5) {
      const board = await api(`/api/fall-trivia/state?playerId=${bea.data.playerId}`);
      assert(board.data.leaderboard?.length === 3, "Q5 leaderboard missing for player");
      assert(board.data.leaderboard[0].name === "Ada", `leader ${board.data.leaderboard[0].name}`);
      const hostBoard = await api("/api/fall-trivia/host", { code: CODE });
      assert(hostBoard.data.leaderboard?.length === 3, "Q5 leaderboard missing for host");
      assert(board.data.reveal?.funFact, "Q5 fun fact missing");
    }
    if (host.phase !== "reveal") break;
    const advanced = await api("/api/fall-trivia/host", { method: "POST", body: { action: "next" }, code: CODE });
    assert(advanced.status === 200, advanced.data?.error ?? "next failed");
    host = advanced.data.view;
    const correct = [0, 1, 0, 1, 1, 3, 1, 1, 0][host.questionNumber - 1];
    for (const player of [ada, bea, cy]) {
      const answered = await api("/api/fall-trivia/answer", {
        method: "POST",
        body: { playerId: player.data.playerId, optionIndex: correct },
      });
      assert(answered.status === 200, `Q${host.questionNumber} ${answered.data?.error}`);
      hidden(answered.data.view, []);
    }
    const shown = await api("/api/fall-trivia/host", { method: "POST", body: { action: "reveal" }, code: CODE });
    host = shown.data.view;
    if (host.questionNumber === 9 && host.phase === "reveal") break;
  }

  assert(host.questionNumber === 9 && host.phase === "reveal", `expected Q9 reveal, got Q${host.questionNumber} ${host.phase}`);
  const opened = await api("/api/fall-trivia/host", { method: "POST", body: { action: "open-wager" }, code: "nope" });
  assert(opened.status === 401, "wager opened with a bad code");
  const wager = await api("/api/fall-trivia/host", { method: "POST", body: { action: "open-wager" }, code: CODE });
  assert(wager.status === 200 && wager.data.view.phase === "wager", wager.data?.error ?? "wager failed");
  const wagerState = await api(`/api/fall-trivia/state?playerId=${ada.data.playerId}`);
  hidden(wagerState.data, ["Turnips", "jack-o'-lanterns", "much easier to carve"]);
  assert(wagerState.data.question.category === "Halloween history", "category missing");
  assert(wagerState.data.question.prompt == null, "wager prompt leaked");

  const adaScore = wager.data.view.players.find((player) => player.name === "Ada").score;
  const beaScore = wager.data.view.players.find((player) => player.name === "Bea").score;
  const cyScore = wager.data.view.players.find((player) => player.name === "Cy").score;
  const tooMuch = await api("/api/fall-trivia/wager", {
    method: "POST",
    body: { playerId: cy.data.playerId, amount: cyScore + 1 },
  });
  assert(tooMuch.status === 400, `over bet ${tooMuch.status}`);
  assert((await api("/api/fall-trivia/wager", { method: "POST", body: { playerId: ada.data.playerId, amount: adaScore } })).status === 200, "ada wager");
  assert((await api("/api/fall-trivia/wager", { method: "POST", body: { playerId: bea.data.playerId, amount: Math.min(500, beaScore) } })).status === 200, "bea wager");
  const beaWager = Math.min(500, beaScore);
  assert((await api("/api/fall-trivia/wager", { method: "POST", body: { playerId: cy.data.playerId, amount: cyScore } })).status === 200, "cy wager");

  const shown = await api("/api/fall-trivia/host", { method: "POST", body: { action: "show-question" }, code: CODE });
  assert(shown.data.view.question.prompt.includes("jack-o'-lanterns"), "question 10 hidden");
  hidden(shown.data.view, ["much easier to carve"]);
  await api("/api/fall-trivia/answer", { method: "POST", body: { playerId: ada.data.playerId, optionIndex: 0 } });
  await api("/api/fall-trivia/answer", { method: "POST", body: { playerId: bea.data.playerId, optionIndex: 2 } });
  const podium = await api("/api/fall-trivia/host", { method: "POST", body: { action: "reveal" }, code: CODE });
  assert(podium.data.view.phase === "podium", podium.data.view.phase);
  const finalPlayers = Object.fromEntries(podium.data.view.players.map((player) => [player.name, player]));
  assert(finalPlayers.Ada.points === adaScore, `ada wager points ${finalPlayers.Ada.points} expected ${adaScore}`);
  assert(finalPlayers.Bea.points === -beaWager, `bea loss ${finalPlayers.Bea.points}`);
  assert(finalPlayers.Cy.points === -cyScore, `cy loss ${finalPlayers.Cy.points}`);
  assert(finalPlayers.Ada.score === adaScore * 2, "ada final score");
  const finalView = await api(`/api/fall-trivia/state?playerId=${cy.data.playerId}`);
  assert(finalView.data.podium.places.length === 3, "podium missing");
  assert(finalView.data.podium.everyone.length === 3, "ranks missing");
  assert(finalView.data.reveal.funFact.includes("easier to carve"), "final fun fact missing");
  assert(finalView.data.you.correct === false, "cy should have lost the wager");

  const cleared = await api("/api/fall-trivia/host", { method: "POST", body: { action: "reset" }, code: CODE });
  assert(cleared.data.view.phase === "lobby", "reset phase");
  assert(cleared.data.view.playerCount === 3, "reset dropped players");
  assert(cleared.data.view.players.every((player) => player.score === 0), "scores not cleared");

  console.log("fall trivia http game passed");
  console.log({
    adaQ1: scores.Ada.points,
    beaQ1: scores.Bea.points,
    adaFinal: finalPlayers.Ada.score,
    beaFinal: finalPlayers.Bea.score,
    cyFinal: finalPlayers.Cy.score,
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

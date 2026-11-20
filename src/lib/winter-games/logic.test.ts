import assert from "node:assert/strict";

import { BINGO_ICON_IDS } from "../../app/winter-games/bingo-icons";
import { BINGO_SYMBOLS, dealCard, drawSymbol, isBingo, validCalled, validCard } from "./bingo";
import { boardProblems, CONTENT } from "./content";
import { winterJoinAddress } from "./join-address";
import { PLAYER_COLORS } from "./constants";
import { activePlayers, applyHostAction, freshState, joinPlayer, own, playerName, rollForPlayer, submitJeopardy } from "./logic";
import { hostView, playerView } from "./views";
import { answersMatch } from "./match";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const P3 = "33333333-3333-4333-8333-333333333333";

function testNumberWords() {
  assert.equal(answersMatch("5", "five"), true);
  assert.equal(answersMatch("five", "5"), true);
  assert.equal(answersMatch("0", "zero"), true);
  assert.equal(answersMatch("zero", "0"), true);
  console.log("testNumberWords passed: 5 matches five, and 0 matches zero");
}

function testMatch() {
  assert.equal(answersMatch(" olaf ", "Olaf"), true);
  assert.equal(answersMatch("Olafs", "Olaf"), true);
  assert.equal(answersMatch("Cesnica", "Česnica"), true);
  assert.equal(answersMatch("yule log", "A log", ["Yule log", "log"]), true);
  assert.equal(answersMatch("olafx", "Olaf"), false);
  assert.equal(answersMatch("5", "five"), true);
  assert.equal(answersMatch("five", "5"), true);
  assert.equal(answersMatch("12", "twelve"), true);
  assert.equal(answersMatch("six", "6"), true);
  assert.equal(answersMatch("five", "six"), false);
}

function testBoard() {
  assert.equal(CONTENT.boardError, null);
  assert.equal(CONTENT.race.challenges.length, 16);
  assert.equal(CONTENT.race.challenges.some((card) => card.text.startsWith("Which reindeer has a red nose")), true);
  assert.equal(CONTENT.race.challenges.some((card) => card.text.startsWith("Name 3 things you'd find in a gift stocking")), true);
  const counts = { candyCane: 0, meltingSnowman: 0, challenge: 0, plain: 0 };
  for (const square of CONTENT.race.layout) counts[square] += 1;
  assert.deepEqual(counts, { candyCane: 4, meltingSnowman: 4, challenge: 7, plain: 15 });
  assert.equal(CONTENT.race.layout[29], "plain");
  assert.equal(CONTENT.race.layout.some((square, index) => square !== "plain" && CONTENT.race.layout[index + 1] !== "plain" && index < 29), false);
  assert.deepEqual(boardProblems(["plain"]), ["The race board needs exactly 30 squares."]);
  const touching = Array.from({ length: 30 }, () => "plain");
  touching[0] = "candyCane";
  touching[1] = "challenge";
  const problems = boardProblems(touching);
  assert.equal(problems.some((line) => line.includes("7 challenges")), true);
  assert.equal(problems.some((line) => line.includes("next to each other")), true);
}

function testJoinAddress() {
  assert.equal(winterJoinAddress({ vercelEnv: "production", host: "conington-abc-con-ington.vercel.app" }), "conington.org/winter-games");
  assert.equal(
    winterJoinAddress({
      vercelEnv: "preview",
      branchUrl: "conington-git-cursor-winter-games-1cdb-con-ington.vercel.app",
      host: "conington-kuglytj2u-con-ington.vercel.app",
    }),
    "conington-git-cursor-winter-games-1cdb-con-ington.vercel.app/winter-games",
  );
  assert.equal(
    winterJoinAddress({ vercelEnv: "preview", host: "conington-kuglytj2u-con-ington.vercel.app" }),
    "conington.org/winter-games",
  );
  assert.equal(winterJoinAddress({ host: "localhost:3461" }), "localhost:3461/winter-games");
}

function testJoinAndScores() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  state = joinPlayer(state, P1, "Elf");
  state = joinPlayer(state, P2, "Snow");
  assert.equal(playerView(state, 0, P1).you?.nickname, "Elf");
  assert.equal(playerView(state, 0, P1).you && "team" in (playerView(state, 0, P1).you as object), false);
  assert.equal("teams" in playerView(state, 0, P1), false);
  assert.equal("teamsMade" in hostView(state, 0), false);
  assert.deepEqual(hostView(state, 0).players.map((player) => player.nickname), ["Elf", "Snow"]);
  assert.throws(() => joinPlayer(state, P3, "elf"), /already has that name/);
  state = joinPlayer(state, P3, "Pip");
  state = joinPlayer(state, P3, "Pip");
  assert.equal(activePlayers(state).length, 3);
  assert.throws(() => applyHostAction(state, { type: "makeTeams", count: 2 }, 0), /Unknown host action/);
  assert.throws(() => applyHostAction(state, { type: "movePlayer", playerId: P1, team: "t1" }, 0), /Unknown host action/);
  assert.throws(() => applyHostAction(state, { type: "startTeam", team: P1 }, 0), /Unknown host action/);
  state = applyHostAction(state, { type: "jeopardyScore", playerId: P1, delta: 200 }, 0);
  state = applyHostAction(state, { type: "jeopardyScore", playerId: P2, delta: 100 }, 0);
  assert.equal(own(state.jeopardy.scores, P1), 200);
  assert.equal(own(state.jeopardy.scores, P2), 100);
  state = applyHostAction(state, { type: "remove", playerId: P3 }, 0);
  assert.equal(activePlayers(state).length, 2);
  assert.equal(hostView(state, 0).players.map((player) => player.nickname).includes("Pip"), false);
  const done = { ...state, jeopardy: { ...state.jeopardy, status: "done" as const } };
  assert.deepEqual(hostView(done, 0).results.jeopardy.winners, ["Elf"]);
  assert.equal("code" in state, false);
  console.log("testJoinAndScores passed: name-only join, per-player scores, remove, no group actions");
}

function testTokenColorsHaveNoYellow() {
  assert.equal(PLAYER_COLORS.length, 5);
  for (const { color } of PLAYER_COLORS) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    // Yellow means lots of red and green with little blue.
    assert.equal(r > 170 && g > 150 && b < 120, false, `${color} looks yellow`);
  }
}

function testTrickyPlayerNames() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  state = joinPlayer(state, P1, "constructor");
  state = joinPlayer(state, P2, "__proto__");
  assert.equal(playerName(state, P1), "constructor");
  assert.equal(playerName(state, P2), "__proto__");
  assert.equal(playerName(state, "constructor"), "a player");
  assert.equal(playerName(state, "__proto__"), "a player");
  assert.equal(own({}, "constructor"), undefined);
  assert.equal(own({}, "__proto__"), undefined);
  // Nicknames can never be used as map keys in host actions.
  for (const bad of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    assert.throws(() => applyHostAction(state, { type: "jeopardyScore", playerId: bad, delta: 100 }, 0), /Pick a player/);
    assert.throws(() => applyHostAction(state, { type: "raceMove", playerId: bad, square: 5 }, 0), /Pick a player/);
  }
  state = applyHostAction(state, { type: "jeopardyScore", playerId: P1, delta: 200 }, 0);
  state = applyHostAction(state, { type: "jeopardyScore", playerId: P2, delta: 100 }, 0);
  assert.equal(own(state.jeopardy.scores, P1), 200);
  assert.equal(own(state.jeopardy.scores, P2), 100);
  assert.equal(own(state.jeopardy.scores, "constructor"), undefined);
  state = applyHostAction(state, { type: "raceStart" }, 0);
  assert.deepEqual(Object.keys(state.race.positions).sort(), [P1, P2].sort());
  const view = hostView(state, 0);
  assert.deepEqual(view.players.map((player) => player.nickname), ["constructor", "__proto__"]);
  assert.deepEqual(view.results.jeopardy.winners, []);
  const done = { ...state, jeopardy: { ...state.jeopardy, status: "done" as const } };
  assert.deepEqual(hostView(done, 0).results.jeopardy.winners, ["constructor"]);
  assert.equal(({} as Record<string, unknown>)[P1], undefined);
  assert.equal(Object.getPrototypeOf({}), Object.prototype);
  assert.equal(activePlayers(state).length, 2);
  console.log("testTrickyPlayerNames passed: constructor and __proto__ are safe nicknames");
}

function testJeopardyLock() {
  let state = applyHostAction(freshState(), { type: "start" }, 1_000);
  state = joinPlayer(state, P1, "One");
  state = joinPlayer(state, P2, "Two");
  const clue = CONTENT.jeopardy.clues[0];
  assert.ok(clue);
  state = applyHostAction(state, { type: "jeopardyOpen", clueId: clue.id }, 2_000);
  state = submitJeopardy(state, P1, "Olaf", 2_100);
  assert.throws(() => submitJeopardy(state, P1, "Other", 2_200), /locked/i);
  state = applyHostAction(state, { type: "jeopardyScore", playerId: P1, delta: -500 }, 3_000);
  assert.equal(own(state.jeopardy.scores, P1), 0);
}

function testRaceNoChain() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  state = joinPlayer(state, P1, "One");
  state = applyHostAction(state, { type: "raceStart" }, 1_000);
  assert.deepEqual([...state.race.deck].sort((a, b) => a - b), CONTENT.race.challenges.map((_, index) => index));
  assert.equal(state.race.turn, P1);
  state = { ...state, race: { ...state.race, turn: P1, phase: "turn", rolled: false } };
  assert.equal(CONTENT.race.layout[0], "candyCane");
  state = rollForPlayer(state, P1, 1_100);
  if (state.race.lastRoll === 1) {
    assert.equal(state.race.positions[P1], 4);
    assert.equal(state.race.phase, "turn");
  }
}

function testBingoSymbols() {
  let checks = 0;
  function ok(value: unknown, expected?: unknown) {
    checks += 1;
    if (arguments.length === 1) assert.ok(value);
    else assert.equal(value, expected);
  }
  const ids: string[] = BINGO_SYMBOLS.map((symbol) => symbol.id);
  ok(BINGO_SYMBOLS.length >= 40 && BINGO_SYMBOLS.length <= 50);
  ok(new Set(ids).size, ids.length);
  const card = dealCard(() => 0.37);
  ok(card.cells.length, 25);
  ok(card.cells[12], "free");
  ok(card.marks[12], true);
  const picked = card.cells.filter((id) => id !== "free");
  ok(picked.length, 24);
  ok(new Set(picked).size, 24);
  for (const id of picked) ok(ids.includes(id));
  ok(JSON.stringify(dealCard(() => 0.2).cells), JSON.stringify(dealCard(() => 0.2).cells));
  ok(validCard(card), true);
  ok(validCard({ cells: card.cells, marks: card.marks.map(() => false) }), false);
  ok(validCalled(["snowman", "tree"]), true);
  ok(validCalled(["snowman", "snowman"]), false);
  ok(validCalled(["not-a-symbol"]), false);
  ok([...ids].sort().join(), [...BINGO_ICON_IDS].sort().join());
  for (const symbol of BINGO_SYMBOLS) ok(symbol.label, symbol.label.toUpperCase());
  for (const dropped of ["sleigh", "candy", "cookie", "teddy", "sweater"]) ok(ids.includes(dropped), false);
  const labels: string[] = BINGO_SYMBOLS.map((symbol) => symbol.label);
  ok(labels.includes("HOT CHOCOLATE"), true);
  ok(labels.includes("HOT COCOA"), false);
  ok(labels.includes("WINTER HAT"), true);
  ok(labels.includes("HAT"), false);
  ok(new Set(labels).size, labels.length);

  const quiet = Array.from({ length: 25 }, (_, index) => index === 12);
  ok(isBingo(quiet), false);
  const row = [...quiet];
  for (let index = 0; index < 5; index += 1) row[index] = true;
  ok(isBingo(row), true);
  const column = [...quiet];
  for (let index = 0; index < 5; index += 1) column[index * 5 + 3] = true;
  ok(isBingo(column), true);
  const down = [...quiet];
  for (const index of [0, 6, 12, 18, 24]) down[index] = true;
  ok(isBingo(down), true);
  down[24] = false;
  ok(isBingo(down), false);
  const up = [...quiet];
  for (const index of [4, 8, 12, 16, 20]) up[index] = true;
  ok(isBingo(up), true);

  let seed = 17;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const called: string[] = [];
  while (called.length < ids.length) {
    const next = drawSymbol(called, random);
    ok(next != null);
    ok(called.includes(next ?? ""), false);
    called.push(next ?? "");
  }
  ok(drawSymbol(called, random), null);
  ok(called.length, ids.length);
  ok([...called].sort().join(), [...ids].sort().join());
  console.log(`bingo symbol tests passed: ${checks} checks, ${ids.length} symbols`);
}

testNumberWords();
testMatch();
testBoard();
testJoinAddress();
testJoinAndScores();
testTokenColorsHaveNoYellow();
testTrickyPlayerNames();
testJeopardyLock();
testRaceNoChain();
testBingoSymbols();
console.log("winter games tests passed");

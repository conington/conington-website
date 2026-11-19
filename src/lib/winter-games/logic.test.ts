import assert from "node:assert/strict";

import { completedLines, freshCard } from "./bingo";
import { boardProblems, CONTENT } from "./content";
import { applyHostAction, freshState, joinPlayer, makeTeams, rollForTeam, submitJeopardy } from "./logic";
import { answersMatch } from "./match";

const ADA = "11111111-1111-4111-8111-111111111111";
const BEA = "22222222-2222-4222-8222-222222222222";
const CY = "33333333-3333-4333-8333-333333333333";
const DEE = "44444444-4444-4444-8444-444444444444";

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
  assert.deepEqual(boardProblems(["plain"]), ["The race board needs exactly 30 squares."]);
}

function testTeams() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  for (const [id, name] of [[ADA, "Ada"], [BEA, "Bea"], [CY, "Cy"], [DEE, "Dee"]] as const) {
    state = joinPlayer(state, id, name, state.code);
  }
  state = makeTeams(state);
  const counts = { snowflake: 0, mitten: 0, pinecone: 0 };
  for (const player of state.players) {
    if (player.team) counts[player.team] += 1;
  }
  assert.deepEqual(Object.values(counts).sort(), [1, 1, 2]);
}

function testJeopardyLock() {
  let state = applyHostAction(freshState(), { type: "start" }, 1_000);
  state = joinPlayer(state, ADA, "Ada", state.code);
  state = joinPlayer(state, BEA, "Bea", state.code);
  state = makeTeams(state);
  const clue = CONTENT.jeopardy.clues[0];
  assert.ok(clue);
  state = applyHostAction(state, { type: "jeopardyOpen", clueId: clue.id }, 2_000);
  const ada = state.players.find((player) => player.id === ADA);
  const bea = state.players.find((player) => player.id === BEA);
  if (ada?.team && bea?.team && ada.team !== bea.team) {
    state = submitJeopardy(state, ADA, "Olaf", 2_100);
    assert.throws(() => submitJeopardy(state, ADA, "Other", 2_200), /locked/i);
  }
  state = applyHostAction(state, { type: "jeopardyScore", team: "snowflake", delta: -500 }, 3_000);
  assert.equal(state.jeopardy.scores.snowflake, 0);
}

function testRaceNoChain() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  state = joinPlayer(state, ADA, "Ada", state.code);
  state = makeTeams(state);
  state = applyHostAction(state, { type: "raceStart" }, 1_000);
  const team = state.race.turn;
  state = applyHostAction(state, { type: "startTeam", team }, 1_000);
  state = { ...state, race: { ...state.race, turn: team, phase: "turn", rolled: false } };
  const before = CONTENT.race.layout[0];
  assert.equal(before, "candyCane");
  state = rollForTeam({ ...state, players: state.players.map((player) => ({ ...player, team })) }, ADA, 1_100);
  if (state.race.lastRoll === 1) {
    assert.equal(state.race.positions[team], 4);
    assert.equal(state.race.phase, "turn");
  }
}

function testBingo() {
  const card = freshCard(() => 0.5);
  assert.equal(card.squares[12], "FREE");
  assert.equal(card.squares.length, 25);
  const marks = Array.from({ length: 25 }, (_, index) => index < 5 || index === 12);
  marks[0] = true;
  marks[1] = true;
  marks[2] = true;
  marks[3] = true;
  marks[4] = true;
  assert.equal(completedLines(marks) >= 1, true);
}

testMatch();
testBoard();
testTeams();
testJeopardyLock();
testRaceNoChain();
testBingo();
console.log("winter games tests passed");

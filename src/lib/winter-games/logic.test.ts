import assert from "node:assert/strict";

import { completedLines, freshCard } from "./bingo";
import { boardProblems, CONTENT } from "./content";
import { winterJoinAddress } from "./join-address";
import { DEFAULT_TEAM_NAMES, TEAM_COLORS } from "./constants";
import { activeTeams, applyHostAction, freshState, joinPlayer, own, rollForTeam, smallestTeam, submitJeopardy, teamName, type GameState } from "./logic";
import { hostView, playerView } from "./views";
import { answersMatch } from "./match";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const P3 = "33333333-3333-4333-8333-333333333333";
const P4 = "44444444-4444-4444-8444-444444444444";

function teamOf(state: GameState, id: string) {
  return state.players.find((player) => player.id === id)?.team ?? null;
}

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

function testTeams() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  state = joinPlayer(state, P1, "Elf");
  state = joinPlayer(state, P2, "Snow");
  // Before the host makes teams, nobody has a team.
  assert.equal(teamOf(state, P1), null);
  assert.equal(playerView(state, 0, P1).you?.team, null);
  assert.equal(playerView(state, 0, P1).teams.length, 0);
  assert.throws(() => applyHostAction(state, { type: "makeTeams", count: 1 }, 0), /2 to 5/);
  assert.throws(() => applyHostAction(state, { type: "makeTeams", count: 6 }, 0), /2 to 5/);
  state = applyHostAction(state, { type: "makeTeams", count: 2 }, 0);
  assert.deepEqual(state.teams.map((team) => team.name), ["Team Frostbite", "Team Jingle"]);
  assert.notEqual(teamOf(state, P1), teamOf(state, P2));
  // Late joiners go to the smallest team.
  state = joinPlayer(state, P3, "Pip");
  state = joinPlayer(state, P4, "Juno");
  const sizes = state.teams.map((team) => state.players.filter((player) => player.team === team.id).length);
  assert.deepEqual(sizes, [2, 2]);
  // Rejoining keeps your team.
  const before = teamOf(state, P3);
  state = joinPlayer(state, P3, "Pip");
  assert.equal(teamOf(state, P3), before);
  // Host can move a player.
  const other = state.teams.find((team) => team.id !== teamOf(state, P1))?.id;
  state = applyHostAction(state, { type: "movePlayer", playerId: P1, team: other }, 0);
  assert.equal(teamOf(state, P1), other);
  assert.throws(() => applyHostAction(state, { type: "movePlayer", playerId: P1, team: "t5" }, 0), /Pick a team/);
  // Reshuffle into 4 teams splits evenly and keeps renamed names.
  state = applyHostAction(state, { type: "renameTeam", team: "t1", name: "Elf Squad" }, 0);
  state = applyHostAction(state, { type: "makeTeams", count: 4 }, 0);
  assert.deepEqual(state.teams.map((team) => team.name), ["Elf Squad", "Team Jingle", "Team Snowdrift", "Team Icicle"]);
  for (const team of state.teams) assert.equal(state.players.filter((player) => player.team === team.id).length, 1);
  assert.throws(() => applyHostAction(state, { type: "renameTeam", team: "t2", name: "elf squad" }, 0), /already has that name/);
  const view = hostView(state, 0);
  assert.equal(view.teams.length, 4);
  assert.equal(new Set(view.teams.map((team) => team.color)).size, 4);
  assert.equal("code" in state, false);
  console.log("testTeams passed: name-only join, auto teams, move, rename, reshuffle");
}

function testSmallestTeamTies() {
  let state = applyHostAction(freshState(), { type: "makeTeams", count: 3 }, 0);
  state = joinPlayer(state, P1, "Elf");
  // All three teams were empty, so any could be picked; with one player, the other two tie.
  const seen = new Set<string>();
  for (let index = 0; index < 3; index += 1) seen.add(smallestTeam(state, () => index) ?? "");
  assert.equal(seen.has(teamOf(state, P1) ?? ""), false);
  assert.equal(seen.size, 2);
}

function testDefaultsHaveNoYellow() {
  assert.deepEqual([...DEFAULT_TEAM_NAMES], ["Team Frostbite", "Team Jingle", "Team Snowdrift", "Team Icicle", "Team Cocoa"]);
  assert.equal(TEAM_COLORS.length, 5);
  for (const { color } of TEAM_COLORS) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    // Yellow means lots of red and green with little blue.
    assert.equal(r > 170 && g > 150 && b < 120, false, `${color} looks yellow`);
  }
}

function testTrickyTeamNames() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  state = joinPlayer(state, P1, "Elf");
  state = joinPlayer(state, P2, "Snow");
  state = applyHostAction(state, { type: "makeTeams", count: 2 }, 0);
  state = applyHostAction(state, { type: "renameTeam", team: "t1", name: "constructor" }, 0);
  state = applyHostAction(state, { type: "renameTeam", team: "t2", name: "__proto__" }, 0);
  assert.equal(teamName(state, "t1"), "constructor");
  assert.equal(teamName(state, "t2"), "__proto__");
  assert.equal(teamName(state, "constructor"), "a team");
  assert.equal(teamName(state, "__proto__"), "a team");
  assert.equal(own({}, "constructor"), undefined);
  assert.equal(own({}, "__proto__"), undefined);
  // Team names can never be used as map keys in host actions.
  for (const bad of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    assert.throws(() => applyHostAction(state, { type: "jeopardyScore", team: bad, delta: 100 }, 0), /Pick a team/);
    assert.throws(() => applyHostAction(state, { type: "raceMove", team: bad, square: 5 }, 0), /Pick a team/);
    assert.throws(() => applyHostAction(state, { type: "movePlayer", playerId: P1, team: bad }, 0), /Pick a team/);
  }
  state = applyHostAction(state, { type: "jeopardyScore", team: "t1", delta: 200 }, 0);
  state = applyHostAction(state, { type: "jeopardyScore", team: "t2", delta: 100 }, 0);
  assert.equal(own(state.jeopardy.scores, "t1"), 200);
  assert.equal(own(state.jeopardy.scores, "t2"), 100);
  assert.equal(own(state.jeopardy.scores, "constructor"), undefined);
  state = applyHostAction(state, { type: "raceStart" }, 0);
  assert.deepEqual(Object.keys(state.race.positions).sort(), ["t1", "t2"]);
  const view = hostView(state, 0);
  assert.deepEqual(view.teams.map((team) => team.name), ["constructor", "__proto__"]);
  assert.deepEqual(view.results.jeopardy.winners, []);
  const done = { ...state, jeopardy: { ...state.jeopardy, status: "done" as const } };
  assert.deepEqual(hostView(done, 0).results.jeopardy.winners, ["constructor"]);
  // Nothing leaked onto Object.prototype.
  assert.equal(({} as Record<string, unknown>).t1, undefined);
  assert.equal(Object.getPrototypeOf({}), Object.prototype);
  assert.equal(activeTeams(state).length, 2);
  console.log("testTrickyTeamNames passed: constructor and __proto__ are safe team names");
}

function testJeopardyLock() {
  let state = applyHostAction(freshState(), { type: "start" }, 1_000);
  state = joinPlayer(state, P1, "One");
  state = joinPlayer(state, P2, "Two");
  state = applyHostAction(state, { type: "makeTeams", count: 2 }, 1_500);
  const red = teamOf(state, P1) ?? "";
  const clue = CONTENT.jeopardy.clues[0];
  assert.ok(clue);
  state = applyHostAction(state, { type: "jeopardyOpen", clueId: clue.id }, 2_000);
  state = submitJeopardy(state, P1, "Olaf", 2_100);
  assert.throws(() => submitJeopardy(state, P1, "Other", 2_200), /locked/i);
  state = applyHostAction(state, { type: "jeopardyScore", team: red, delta: -500 }, 3_000);
  assert.equal(own(state.jeopardy.scores, red), 0);
}

function testRaceNoChain() {
  let state = applyHostAction(freshState(), { type: "start" }, 0);
  state = joinPlayer(state, P1, "One");
  state = applyHostAction(state, { type: "makeTeams", count: 2 }, 500);
  state = applyHostAction(state, { type: "raceStart" }, 1_000);
  assert.deepEqual([...state.race.deck].sort((a, b) => a - b), CONTENT.race.challenges.map((_, index) => index));
  const team = state.race.turn;
  assert.equal(team, teamOf(state, P1));
  state = { ...state, race: { ...state.race, turn: team, phase: "turn", rolled: false } };
  assert.equal(CONTENT.race.layout[0], "candyCane");
  state = rollForTeam(state, P1, 1_100);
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

testNumberWords();
testMatch();
testBoard();
testJoinAddress();
testTeams();
testSmallestTeamTies();
testDefaultsHaveNoYellow();
testTrickyTeamNames();
testJeopardyLock();
testRaceNoChain();
testBingo();
console.log("winter games tests passed");

import assert from "node:assert/strict";

import { FINISH, GIFTS_TO_FINISH, JOKES, LOOP_BACK, RULES, SPACES, START } from "./board";
import {
  applyHost,
  boardView,
  BoardError,
  chooseRoute,
  currentPlayer,
  freshBoard,
  isBoardState,
  joinBoard,
  normalizeName,
  removePlayer,
  roll,
  skipTurn,
  type BoardState,
} from "./logic";
import { assignTree, EXTRA_TREES, TREES } from "./trees";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const P3 = "33333333-3333-4333-8333-333333333333";

/** A die that always shows `n`. */
const die = (n: number) => () => (n - 1) / 6 + 0.01;

const key = (k: string) => {
  const space = SPACES.find((entry) => entry.key === k);
  assert.ok(space, k);
  return space.index;
};

function withPlayers(): BoardState {
  let state = freshBoard();
  state = joinBoard(state, { playerId: P1, name: "  Snow   Fox ", tree: "pine" }, 1);
  state = joinBoard(state, { playerId: P2, name: "Ice Owl", tree: "pine" }, 2);
  state = joinBoard(state, { playerId: P3, name: "Elf Nine", tree: "plum" }, 3);
  return state;
}

function place(state: BoardState, id: string, pos: number, gifts = 0): BoardState {
  return { ...state, players: state.players.map((p) => (p.id === id ? { ...p, pos, gifts } : p)) };
}

function player(state: BoardState, id: string) {
  const found = state.players.find((p) => p.id === id);
  assert.ok(found);
  return found;
}

function throwsBoard(fn: () => unknown, pattern: RegExp) {
  assert.throws(fn, (error: unknown) => error instanceof BoardError && pattern.test(error.message));
}

function testBoardShape() {
  const forks = SPACES.filter((s) => s.kind === "fork");
  assert.equal(forks.length, 2);
  for (const fork of forks) {
    assert.equal(fork.next.length, 2);
    assert.equal(SPACES[fork.next[0]].branch, "icy");
    assert.equal(SPACES[fork.next[1]].branch, "cozy");
  }
  // About 30 squares on the shortest walk.
  let pos = START;
  let steps = 0;
  while (pos !== FINISH) {
    pos = SPACES[pos].next[0];
    steps += 1;
  }
  assert.ok(steps >= 28 && steps <= 34, `short walk is ${steps}`);
  // Cozy paths are longer and hold more gifts than icy ones. Icy ones hold the slides.
  const icy = SPACES.filter((s) => s.branch === "icy");
  const cozy = SPACES.filter((s) => s.branch === "cozy");
  assert.ok(cozy.length > icy.length);
  assert.ok(cozy.filter((s) => s.kind === "gift").length > icy.filter((s) => s.kind === "gift").length);
  assert.ok(icy.filter((s) => s.kind === "slide").length > cozy.filter((s) => s.kind === "slide").length);
  for (const s of SPACES) {
    if (s.kind === "ladder") assert.ok(s.to != null && s.to > s.index, `${s.key} ladder goes up`);
    if (s.kind === "slide") assert.ok(s.to != null && s.to < s.index, `${s.key} slide goes down`);
    if (s.to != null) assert.equal(SPACES[s.to].kind, "joke", `${s.key} lands on a plain joke square`);
    if (s.kind !== "finish") assert.ok(s.next.length >= 1, `${s.key} leads somewhere`);
  }
  assert.ok(SPACES.filter((s) => s.kind === "gift").length >= GIFTS_TO_FINISH * 3);
  assert.ok(SPACES.filter((s) => s.kind === "joke").length >= 12);
  assert.equal(SPACES[LOOP_BACK].kind, "fork");
  assert.equal(RULES.length, 3);
}

function testJokes() {
  assert.ok(JOKES.length >= 20);
  assert.equal(new Set(JOKES.map((j) => j.q)).size, JOKES.length);
  for (const joke of JOKES) {
    assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(joke.q + joke.a), false, "no emojis");
    assert.ok(joke.q.length <= 60 && joke.a.length <= 60, joke.q);
  }
}

function testTrees() {
  assert.equal(TREES.length, 10);
  assert.equal(new Set(TREES.map((t) => t.topper)).size, 10, "every tree has its own topper");
  assert.equal(new Set(TREES.map((t) => t.body)).size, 10);
  const colors = [...TREES, ...EXTRA_TREES].flatMap((t) => [t.body, t.shade, t.topperColor, ...t.baubles]);
  for (const hex of colors) assert.equal(isYellowish(hex), false, `${hex} looks yellow or gold`);
  assert.equal(assignTree("plum", []), "plum");
  assert.equal(assignTree("plum", ["plum"]), "pine");
  assert.equal(assignTree("nope", ["pine"]), "cherry");
  const all = TREES.map((t) => t.id);
  assert.equal(assignTree("pine", all), EXTRA_TREES[0].id, "all taken hands out a spare color");
}

function isYellowish(hex: string): boolean {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 0.2) return false;
  let h = 0;
  if (max === r) h = ((g - b) / (max - min)) % 6;
  else if (max === g) h = (b - r) / (max - min) + 2;
  else h = (r - g) / (max - min) + 4;
  h = (h * 60 + 360) % 360;
  return h >= 35 && h <= 75;
}

function testJoin() {
  const state = withPlayers();
  assert.equal(player(state, P1).name, "Snow Fox");
  assert.equal(player(state, P1).tree, "pine");
  assert.notEqual(player(state, P2).tree, "pine", "a taken tree is never shared");
  assert.equal(player(state, P3).tree, "plum");
  assert.equal(joinBoard(state, { playerId: P1, name: "Again", tree: "ice" }, 9), state, "joining twice is a no-op");
  throwsBoard(() => joinBoard(state, { playerId: crypto.randomUUID(), name: "ice owl", tree: "ice" }, 9), /already has that name/);
  throwsBoard(() => joinBoard(state, { playerId: crypto.randomUUID(), name: "   ", tree: "ice" }, 9), /name/);
  assert.equal(normalizeName("a\u0007b"), "ab");
  assert.equal(normalizeName("x".repeat(40)).length, 20);
  assert.ok(isBoardState(state));
}

function testTurnOrderAndMoves() {
  let state = withPlayers();
  assert.equal(currentPlayer(state)?.id, P1);
  throwsBoard(() => roll(state, P2, { random: die(3) }), /not your turn/);
  state = roll(state, P1, { random: die(1) });
  assert.equal(player(state, P1).pos, key("r1-1"));
  assert.equal(state.last?.kind, "joke");
  assert.ok(state.last?.joke?.q);
  assert.equal(state.last?.roll, 1);
  assert.equal(currentPlayer(state)?.id, P2);
  const view = boardView(state, P2);
  assert.equal(view.turnId, P2);
  assert.equal(view.you, P2);
  // Gift square.
  state = roll(state, P2, { random: die(2) });
  assert.equal(player(state, P2).pos, key("r1-2"));
  assert.equal(player(state, P2).gifts, 1);
  // Ladder: r1-3 climbs to r2-5.
  state = roll(state, P3, { random: die(3) });
  assert.equal(player(state, P3).pos, key("r2-5"));
  assert.equal(state.last?.kind, "ladder");
  assert.equal(currentPlayer(state)?.id, P1, "turn wraps back to the first player");
  // Host rolls for the current player.
  state = applyHost(state, { action: "roll" }, die(3));
  assert.equal(player(state, P1).pos, key("r1-4"));
  assert.equal(state.last?.byHost, true);
  assert.equal(currentPlayer(state)?.id, P2);
}

function testForkAndSlide() {
  let state = place(withPlayers(), P1, key("r1-6"));
  // Roll 4 from r1-6: r1-7, r1-8 (fork, stop and ask) with 2 steps left.
  state = roll(state, P1, { random: die(4) });
  assert.equal(player(state, P1).pos, key("r1-8"));
  assert.deepEqual(state.pending, { playerId: P1, steps: 2, roll: 4 });
  throwsBoard(() => roll(state, P1, { random: die(1) }), /fork/);
  throwsBoard(() => chooseRoute(state, P2, "icy"), /no fork/);
  // Icy: ia-0 then ia-1.
  const icy = chooseRoute(state, P1, "icy");
  assert.equal(player(icy, P1).pos, key("ia-1"));
  assert.equal(icy.pending, null);
  assert.equal(currentPlayer(icy)?.id, P2);
  // Host can pick for them instead. Cozy: ca-0, ca-1.
  const cozy = applyHost(state, { action: "choose", route: "cozy" });
  assert.equal(player(cozy, P1).pos, key("ca-1"));
  // Landing on the icy slide sends you back.
  let slid = chooseRoute({ ...state, pending: { playerId: P1, steps: 1, roll: 3 } }, P1, "icy");
  assert.equal(player(slid, P1).pos, key("r1-4"));
  assert.equal(slid.last?.kind, "slide");
  // Landing exactly on a fork asks right away, and the pick is kept for the next roll.
  slid = place(withPlayers(), P1, key("r1-6"));
  slid = roll(slid, P1, { random: die(2) });
  assert.equal(slid.pending?.steps, 0);
  slid = chooseRoute(slid, P1, "cozy");
  assert.equal(player(slid, P1).pos, key("r1-8"));
  assert.equal(currentPlayer(slid)?.id, P2);
  slid = skipTurn(skipTurn(slid));
  slid = roll(slid, P1, { random: die(1) });
  assert.equal(player(slid, P1).pos, key("ca-0"));
}

function testFinish() {
  // Without 3 gifts, the North Pole sends you back to fork B to collect more.
  let state = place(withPlayers(), P1, key("r3-6"), 2);
  state = roll(state, P1, { random: die(6) });
  assert.equal(player(state, P1).pos, LOOP_BACK);
  assert.equal(state.last?.kind, "loop");
  assert.equal(state.pending?.playerId, P1);
  assert.equal(state.phase, "playing");
  state = applyHost(state, { action: "choose", route: "cozy" });
  assert.equal(state.pending, null);
  assert.equal(currentPlayer(state)?.id, P2);
  // With 3 gifts, an overshoot still finishes. No exact roll needed.
  let win = place(withPlayers(), P1, key("r3-6"), 3);
  win = roll(win, P1, { random: die(6) });
  assert.equal(player(win, P1).pos, FINISH);
  assert.equal(win.phase, "won");
  assert.equal(win.winnerId, P1);
  assert.equal(win.last?.kind, "win");
  throwsBoard(() => roll(win, P2, { random: die(1) }), /over/);
  const again = applyHost(win, { action: "restart" });
  assert.equal(again.phase, "playing");
  assert.ok(again.players.every((p) => p.pos === START && p.gifts === 0));
  assert.equal(again.players.length, 3);
  assert.equal(applyHost(win, { action: "clear" }).players.length, 0);
}

function testRemoveAndSkip() {
  let state = withPlayers();
  state = skipTurn(state);
  assert.equal(currentPlayer(state)?.id, P2);
  assert.equal(state.last?.kind, "skip");
  // Removing the current player hands the turn to the next one.
  state = removePlayer(state, P2);
  assert.equal(currentPlayer(state)?.id, P3);
  // Removing someone earlier in the order keeps the same current player.
  state = removePlayer(state, P1);
  assert.equal(currentPlayer(state)?.id, P3);
  state = removePlayer(state, P3);
  assert.equal(currentPlayer(state), null);
  throwsBoard(() => removePlayer(state, P3), /left/);
  // Removing a player who is stuck at a fork clears the fork.
  let fork = place(withPlayers(), P1, key("r1-7"));
  fork = roll(fork, P1, { random: die(1) });
  assert.ok(fork.pending);
  fork = applyHost(fork, { action: "remove", playerId: P1 });
  assert.equal(fork.pending, null);
  assert.equal(currentPlayer(fork)?.id, P2);
  // Removing the last player in the order wraps the turn to the first.
  let tail = skipTurn(skipTurn(withPlayers()));
  assert.equal(currentPlayer(tail)?.id, P3);
  tail = removePlayer(tail, P3);
  assert.equal(currentPlayer(tail)?.id, P1);
}

function testFullGameEnds() {
  let state = withPlayers();
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let turn = 0; turn < 2000 && state.phase === "playing"; turn += 1) {
    if (state.pending) {
      state = applyHost(state, { action: "choose", route: random() < 0.5 ? "icy" : "cozy" });
      continue;
    }
    const current = currentPlayer(state);
    assert.ok(current);
    state = roll(state, current.id, { random });
  }
  assert.equal(state.phase, "won");
  const winner = player(state, state.winnerId ?? "");
  assert.ok(winner.gifts >= GIFTS_TO_FINISH);
  assert.equal(winner.pos, FINISH);
}

testBoardShape();
testJokes();
testTrees();
testJoin();
testTurnOrderAndMoves();
testForkAndSlide();
testFinish();
testRemoveAndSkip();
testFullGameEnds();
console.log("winter board tests passed");

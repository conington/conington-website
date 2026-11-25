import assert from "node:assert/strict";

import { playGame } from "./simulate";
import { FINISH, GIFTS_TO_FINISH, JOKES, LOOP_BACK, previousOf, RULES, SPACES, SPECIAL_KINDS, START, validateBoard } from "./board";
import {
  answerQuiz,
  applyHost,
  boardView,
  BoardError,
  chooseRoute,
  currentPlayer,
  DEFAULT_CLOCK_MINUTES,
  ELF_MAX_GAP,
  ELF_MAX_PER_GAME,
  ELF_MIN_GAP,
  ELF_MS,
  freshBoard,
  GRINCH_MISSES,
  GRINCH_PICK_MS,
  isBoardState,
  joinBoard,
  loadBoard,
  needsTick,
  normalizeName,
  QUIZ_MS,
  removePlayer,
  roll,
  skipTurn,
  steal,
  stop,
  tick,
  TURN_MS,
  turnDeadline,
  type BoardState,
} from "./logic";
import { assignTree, EXTRA_TREES, TREES } from "./trees";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const P3 = "33333333-3333-4333-8333-333333333333";

/** A die that always shows `n`. */
const die = (n: number) => () => (n - 1) / 6 + 0.01;
const T0 = 1_000_000;

/** Roll each value in turn for the current player (no stop). */
function rolls(state: BoardState, id: string, values: number[], now = T0): BoardState {
  let next = state;
  for (const v of values) next = roll(next, id, { random: die(v), now });
  return next;
}

/** Roll the values, then stop: moves the sum. */
function move(state: BoardState, id: string, values: number[], now = T0): BoardState {
  return stop(rolls(state, id, values, now), id, { now, random: die(1) });
}

/** The next joke is a 3rd one, so it gets a punchline guess. */
const quizNext = (state: BoardState): BoardState => ({ ...state, jokeCursor: 2 });

/** Everyone answers nothing and the guess times out. */
function closeQuiz(state: BoardState): BoardState {
  return state.quiz ? tick(state, state.quiz.endsAt) : state;
}

const key = (k: string) => {
  const space = SPACES.find((entry) => entry.key === k);
  assert.ok(space, k);
  return space.index;
};

/** The older rule tests run with the elf already used up, so it never interrupts them. */
const calm = (state: BoardState): BoardState => ({ ...state, elfCount: ELF_MAX_PER_GAME });

function withPlayers(): BoardState {
  let state = calm(freshBoard());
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
  // About 50 squares on the shortest walk.
  let pos = START;
  let steps = 0;
  while (pos !== FINISH) {
    pos = SPACES[pos].next[0];
    steps += 1;
  }
  assert.ok(steps >= 46 && steps <= 54, `short walk is ${steps}`);
  // Cozy paths are longer and hold more gifts than icy ones. Icy ones hold the slides.
  const icy = SPACES.filter((s) => s.branch === "icy");
  const cozy = SPACES.filter((s) => s.branch === "cozy");
  assert.ok(cozy.length > icy.length);
  assert.ok(cozy.filter((s) => s.kind === "gift").length > icy.filter((s) => s.kind === "gift").length);
  assert.ok(icy.filter((s) => s.kind === "slide").length > cozy.filter((s) => s.kind === "slide").length);
  for (const s of SPACES) {
    if (s.kind === "ladder") assert.ok(s.to != null && s.to > s.index, `${s.key} ladder goes up`);
    if (s.kind === "slide") assert.ok(s.to != null && s.to < s.index, `${s.key} slide goes down`);
    if (s.to != null) assert.ok(["joke", "grinch"].includes(SPACES[s.to].kind), `${s.key} lands on a joke or Grinch square`);
    if (s.kind !== "finish") assert.ok(s.next.length >= 1, `${s.key} leads somewhere`);
  }
  assert.ok(SPACES.filter((s) => s.kind === "gift").length >= GIFTS_TO_FINISH * 3);
  assert.ok(SPACES.filter((s) => s.kind === "joke").length >= 12);
  assert.equal(SPACES[LOOP_BACK].kind, "fork");
  assert.ok(RULES.length <= 4);
  for (const rule of RULES) {
    assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(rule), false, "no emojis");
    assert.equal(/\btap\b|phone/i.test(rule), false, "click, not tap");
  }
}

function testJokes() {
  assert.ok(JOKES.length >= 20);
  assert.equal(new Set(JOKES.map((j) => j.q)).size, JOKES.length);
  for (const joke of JOKES) {
    assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(joke.q + joke.a), false, "no emojis");
    assert.ok(joke.q.length <= 60 && joke.a.length <= 60, joke.q);
    assert.equal(joke.fakes.length, 2, joke.q);
    assert.equal(new Set([joke.a, ...joke.fakes]).size, 3, `${joke.q} has 3 different punchlines`);
    for (const fake of joke.fakes) {
      assert.ok(fake.length > 0 && fake.length <= 60, fake);
      assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(fake), false, "no emojis");
    }
  }
}

function testJokeDeck() {
  // 24 jokes for 30 joke squares: within one game no joke repeats until every joke is told,
  // then the deck is reshuffled.
  let seed = 3;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  let state = withPlayers();
  const told: string[] = [];
  for (let i = 0; i < JOKES.length * 2 + 5; i += 1) {
    const who = currentPlayer(state);
    assert.ok(who);
    // Park the player just before the joke at r1-4 and move 1 onto it.
    state = place({ ...state, quiz: null, reveal: null }, who.id, key("r1-3"));
    state = rolls(state, who.id, [2], T0);
    state = { ...state, turnTotal: 1, turnRolls: [1] };
    state = stop(state, who.id, { now: T0, random });
    assert.equal(state.last?.kind, "joke");
    told.push(state.last?.joke?.q ?? "");
    assert.equal(state.jokeDeck.length, (JOKES.length - (told.length % JOKES.length)) % JOKES.length);
  }
  const first = told.slice(0, JOKES.length);
  const second = told.slice(JOKES.length, JOKES.length * 2);
  assert.equal(new Set(first).size, JOKES.length, "the first 24 jokes are all different");
  assert.equal(new Set(second).size, JOKES.length, "so are the next 24");
  assert.notDeepEqual(first, second, "the deck is reshuffled");
  // The deck is saved with the game, Play again starts a new one, and old saves load with an empty deck.
  assert.ok(isBoardState(state));
  assert.equal(applyHost(state, { action: "restart" }).jokeDeck.length, 0);
  const legacy = { ...freshBoard() } as Partial<BoardState>;
  delete legacy.jokeDeck;
  assert.deepEqual(loadBoard(legacy).jokeDeck, []);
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

function testValidator() {
  assert.deepEqual(validateBoard(), []);
  const grinches = SPACES.filter((s) => s.kind === "grinch");
  assert.equal(grinches.length, 6, "about 4 per 41 squares");
  for (const g of grinches) {
    for (const near of [...previousOf(g.index), ...g.next]) {
      assert.equal(SPECIAL_KINDS.includes(SPACES[near].kind), false, `${g.key} next to ${SPACES[near].key}`);
    }
  }
  // At least one ladder and one slide drop you onto a Grinch.
  assert.ok(SPACES.some((s) => s.kind === "ladder" && s.to != null && SPACES[s.to].kind === "grinch"));
  assert.ok(SPACES.some((s) => s.kind === "slide" && s.to != null && SPACES[s.to].kind === "grinch"));
  // A bad layout is caught: a Grinch next to the ladder, and a slide onto a gift.
  const broken = SPACES.map((s) => ({ ...s }));
  broken[key("r1-12")].kind = "grinch";
  broken[key("ia-0")].to = key("r1-5");
  const problems = validateBoard(broken);
  assert.ok(problems.some((p) => /r1-12 sits next to ladder/.test(p)), problems.join("; "));
  assert.ok(problems.some((p) => /ia-0 lands on gift/.test(p)), problems.join("; "));
  // Ladders and slides never sit side by side.
  const crowded = SPACES.map((s) => ({ ...s }));
  crowded[key("r1-10")].kind = "slide";
  crowded[key("r1-10")].to = key("r1-7");
  assert.ok(validateBoard(crowded).some((p) => /r1-10 sits next to ladder r1-11/.test(p)), validateBoard(crowded).join("; "));
}

function testPushYourLuck() {
  let state = withPlayers();
  assert.equal(currentPlayer(state)?.id, P1);
  throwsBoard(() => roll(state, P2, { random: die(3) }), /not your turn/);
  throwsBoard(() => stop(state, P1), /Roll first/);
  // Rolls add up. Nothing moves until Stop.
  state = rolls(state, P1, [5, 4, 6]);
  assert.equal(player(state, P1).pos, START);
  assert.equal(state.turnTotal, 15);
  assert.deepEqual(state.turnRolls, [5, 4, 6]);
  assert.equal(state.last?.kind, "roll");
  assert.equal(state.last?.total, 15);
  assert.equal(currentPlayer(state)?.id, P1, "still your turn while you push");
  let view = boardView(state, P2, T0);
  assert.equal(view.turnTotal, 15);
  assert.deepEqual(view.turnRolls, [5, 4, 6]);
  // Stop moves the total: 15 from start passes r1-14 (a fork at 14) so it waits there with 1 left.
  state = stop(state, P1, { now: T0 });
  assert.equal(player(state, P1).pos, key("r1-14"));
  assert.deepEqual(state.pending, { playerId: P1, steps: 1, total: 15 });
  assert.equal(state.turnTotal, 0);
  state = chooseRoute(state, P1, "cozy", { now: T0 });
  assert.equal(player(state, P1).pos, key("ca-0"));
  assert.equal(player(state, P1).gifts, 1);
  assert.match(state.last?.text ?? "", /^Moved 15\. /);
  assert.equal(currentPlayer(state)?.id, P2);
  // No cap on rolls.
  state = rolls(state, P2, Array.from({ length: 12 }, () => 2));
  assert.equal(state.turnTotal, 24);
  // Host can roll again and stop for the current player.
  state = applyHost(state, { action: "roll" }, { random: die(2), now: T0 });
  assert.equal(state.turnTotal, 26);
  assert.equal(state.last?.byHost, true);
  state = applyHost(state, { action: "stop" }, { now: T0 });
  assert.deepEqual(state.pending, { playerId: P2, steps: 12, total: 26 }, "a long move waits at the fork with the rest");
  view = boardView(state, null, T0);
  assert.equal(view.turnTotal, 0);
}

function testBust() {
  let state = rolls(withPlayers(), P1, [5, 6, 3]);
  state = roll(state, P1, { random: die(1), now: T0 });
  assert.equal(state.last?.kind, "bust");
  assert.match(state.last?.text ?? "", /Snowed in!/);
  assert.equal(state.last?.total, 14, "the bust shows the lost total");
  assert.equal(player(state, P1).pos, START, "the piece doesn't move");
  assert.equal(state.turnTotal, 0);
  assert.equal(currentPlayer(state)?.id, P2, "the turn ends");
  assert.deepEqual(state.stats.biggestBust && { id: state.stats.biggestBust.id, total: state.stats.biggestBust.total }, { id: P1, total: 14 });
  // A smaller bust doesn't replace the record. A bust on the first roll loses nothing.
  state = rolls(state, P2, [2, 1]);
  assert.equal(state.stats.biggestBust?.total, 14);
  state = roll(state, P3, { random: die(1), now: T0 });
  assert.equal(state.last?.total, 0);
  assert.equal(state.stats.biggestBust?.id, P1);
  // The winner view shows the record.
  assert.equal(boardView(state, null, T0).stats.biggestBust?.name, "Snow Fox");
}

function testRaces() {
  let state = withPlayers();
  const seen = state.step;
  state = roll(state, P1, { random: die(4), now: T0, step: seen });
  // A double click sends the same step again: refused, nothing changes.
  throwsBoard(() => roll(state, P1, { random: die(4), now: T0, step: seen }), /just changed/);
  throwsBoard(() => stop(state, P1, { now: T0, step: seen }), /just changed/);
  // The host and the player click at the same moment: the second one is refused.
  const hostFirst = applyHost(state, { action: "stop", step: state.step }, { now: T0 });
  throwsBoard(() => stop(hostFirst, P1, { now: T0, step: state.step }), /just changed/);
  // Joining doesn't count as a turn change, so a click made while someone joins still works.
  const joined = joinBoard(state, { playerId: crypto.randomUUID(), name: "Late Elf", tree: "ice" }, 5);
  assert.equal(joined.step, state.step);
  const ok = stop(joined, P1, { now: T0, step: state.step });
  assert.equal(player(ok, P1).pos, key("r1-4"));
  // Old saves without the new fields still load.
  const legacy = { ...freshBoard() } as Partial<BoardState>;
  delete legacy.step;
  delete legacy.stats;
  const loaded = loadBoard(legacy);
  assert.equal(loaded.step, 0);
  assert.deepEqual(loaded.stats, { biggestBust: null, steals: {} });
}

function testLaddersSlidesFinish() {
  // Ladder: r1-11 climbs to r2-3.
  const state = move(withPlayers(), P1, [5, 6]);
  assert.equal(player(state, P1).pos, key("r2-3"));
  assert.equal(state.last?.kind, "ladder");
  assert.equal(state.last?.via, "ladder");
  // Icy slide from a fork pick.
  let slid = place(withPlayers(), P1, key("r2-13"));
  slid = move(slid, P1, [2]);
  assert.equal(slid.pending?.steps, 1);
  slid = chooseRoute(slid, P1, "icy", { now: T0 });
  assert.equal(player(slid, P1).pos, key("r2-11"));
  assert.equal(slid.last?.kind, "slide");
  // Landing exactly on a fork asks right away, and the pick is kept for the next move.
  let fork = place(withPlayers(), P1, key("r1-12"));
  fork = move(fork, P1, [2]);
  assert.equal(fork.pending?.steps, 0);
  fork = chooseRoute(fork, P1, "cozy", { now: T0 });
  assert.equal(currentPlayer(fork)?.id, P2);
  fork = skipTurn(skipTurn(fork));
  fork = move(fork, P1, [2]);
  assert.equal(player(fork, P1).pos, key("ca-1"));
  // Without 3 gifts, the North Pole loops back to fork B.
  let finish = place(withPlayers(), P1, key("r3-9"), 2);
  finish = move(finish, P1, [5]);
  assert.equal(player(finish, P1).pos, LOOP_BACK);
  assert.equal(finish.last?.kind, "loop");
  finish = applyHost(finish, { action: "choose", route: "cozy" }, { now: T0 });
  assert.equal(currentPlayer(finish)?.id, P2);
  // With 3 gifts an overshoot still wins.
  let win = place(withPlayers(), P1, key("r3-9"), 3);
  win = move(win, P1, [4, 5]);
  assert.equal(win.phase, "won");
  assert.equal(win.winnerId, P1);
  assert.equal(win.last?.kind, "win");
  throwsBoard(() => roll(win, P2, { random: die(2) }), /over/);
  const again = applyHost(win, { action: "restart" });
  assert.ok(again.players.every((p) => p.pos === START && p.gifts === 0));
  assert.equal(again.stats.biggestBust, null);
  assert.equal(applyHost(win, { action: "clear" }).players.length, 0);
}

function testGrinch() {
  // Ice Owl has 2 gifts. Snow Fox lands on the Grinch at r1-8.
  let state = place(place(withPlayers(), P2, key("r1-1"), 2), P3, key("r1-1"), 0);
  state = move(state, P1, [4, 4]);
  assert.equal(player(state, P1).pos, key("r1-8"));
  assert.equal(state.last?.kind, "grinch");
  assert.equal(state.grinch?.playerId, P1);
  assert.equal(currentPlayer(state)?.id, P1, "the turn waits for the pick");
  const view = boardView(state, P1, T0);
  assert.deepEqual(view.grinch?.targets.map((t) => t.id), [P2], "only players with a gift");
  throwsBoard(() => roll(state, P1, { random: die(2) }), /Grinch/);
  throwsBoard(() => steal(state, P1, P3), /has a gift/);
  throwsBoard(() => steal(state, P1, P1), /itself/);
  throwsBoard(() => steal(state, P2, P1), /not picking/);
  const stole = steal(state, P1, P2, { now: T0 });
  assert.equal(player(stole, P1).gifts, 1);
  assert.equal(player(stole, P2).gifts, 1);
  assert.equal(stole.last?.kind, "steal");
  assert.equal(stole.last?.text, "Snow Fox's Grinch stole a gift from Ice Owl!");
  assert.equal(stole.last?.victim?.id, P2);
  assert.equal(stole.grinch, null);
  assert.equal(currentPlayer(stole)?.id, P2);
  assert.equal(boardView(stole, null, T0).stats.grinchiest?.name, "Snow Fox");
  // The host picks for an absent player, or skips.
  const hostPick = applyHost(state, { action: "steal", victimId: P2 }, { now: T0 });
  assert.equal(player(hostPick, P1).gifts, 1);
  assert.equal(hostPick.last?.byHost, true);
  const skipped = applyHost(state, { action: "skip" }, { now: T0 });
  assert.equal(skipped.grinch, null);
  assert.equal(currentPlayer(skipped)?.id, P2);
  // Timeout: after 30s the Grinch grabs from the player with the most gifts.
  assert.equal(needsTick(state, T0 + GRINCH_PICK_MS - 1), false);
  assert.equal(needsTick(state, T0 + GRINCH_PICK_MS), true);
  const timed = tick(state, T0 + GRINCH_PICK_MS);
  assert.equal(player(timed, P2).gifts, 1);
  assert.match(timed.last?.text ?? "", /^Time's up!/);
  assert.equal(timed.step, state.step + 1, "a timeout also refuses stale clicks");
  // The only victim leaves: a miss line and the turn moves on.
  const left = removePlayer(state, P2, T0);
  assert.equal(left.grinch, null);
  assert.equal(left.last?.kind, "grinch-miss");
  assert.equal(currentPlayer(left)?.id, P3);
  // The thief leaves: the pick is gone.
  const thiefLeft = removePlayer(state, P1, T0);
  assert.equal(thiefLeft.grinch, null);
  // Thief reaching 3 gifts gets told to head for the North Pole, but has not won yet.
  const rich = place(state, P1, key("r1-8"), 2);
  const three = steal(rich, P1, P2, { now: T0 });
  assert.equal(player(three, P1).gifts, 3);
  assert.match(three.last?.text ?? "", /Off to the North Pole!/);
  assert.equal(three.phase, "playing");
}

function testGrinchMissAndLadder() {
  // Nobody has a gift: a miss line, rotating, and the turn passes.
  let state = move(withPlayers(), P1, [4, 4]);
  assert.equal(state.last?.kind, "grinch-miss");
  assert.ok(state.last?.text.includes(GRINCH_MISSES[0]));
  assert.equal(state.grinch, null);
  assert.equal(currentPlayer(state)?.id, P2);
  state = move(state, P2, [4, 4]);
  assert.ok(state.last?.text.includes(GRINCH_MISSES[1]), "the next miss uses the next line");
  for (const line of GRINCH_MISSES) assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(line), false);
  // The candy-cane ladder r2-9 lands on the Grinch at r3-5.
  let ladder = place(place(withPlayers(), P1, key("r2-7")), P2, key("r1-1"), 1);
  ladder = move(ladder, P1, [2]);
  assert.equal(player(ladder, P1).pos, key("r3-5"));
  assert.equal(ladder.last?.kind, "grinch");
  assert.equal(ladder.last?.via, "ladder");
  assert.equal(ladder.grinch?.playerId, P1);
}

function testBumping() {
  // Ice Owl sits on r1-5 (a gift). Snow Fox lands there exactly: Ice Owl goes back 3 to r1-2.
  let state = place(withPlayers(), P2, key("r1-5"), 0);
  state = move(state, P1, [5]);
  assert.equal(player(state, P1).pos, key("r1-5"));
  assert.equal(player(state, P1).gifts, 1, "the mover still gets the square");
  assert.equal(player(state, P2).pos, key("r1-2"));
  assert.equal(player(state, P2).gifts, 0, "the bumped tree's new square does nothing");
  assert.deepEqual(state.last?.bumped.map((b) => b.id), [P2]);
  assert.match(state.last?.text ?? "", /Snow Fox bumped Ice Owl back 3!/);
  // Bumps happen where you come to rest, after a ladder.
  let ladder = place(withPlayers(), P2, key("r2-3"));
  ladder = move(ladder, P1, [5, 6]);
  assert.equal(player(ladder, P1).pos, key("r2-3"));
  assert.equal(player(ladder, P2).pos, key("r2-0"), "back 3 along the path");
  // Passing over a tree does nothing. Start never bumps.
  let pass = place(withPlayers(), P2, key("r1-2"));
  pass = move(pass, P1, [4]);
  assert.equal(player(pass, P2).pos, key("r1-2"));
  assert.equal(pass.last?.bumped.length, 0);
  // Near the start you only go back as far as Start.
  let near = place(withPlayers(), P2, key("r1-2"), 1);
  near = move(near, P1, [2]);
  assert.equal(player(near, P2).pos, START);
  assert.equal(player(near, P2).gifts, 1);
}

function testPunchline() {
  // Only every 3rd joke gets a guess: jokes 1 and 2 just show the joke and its answer.
  let plain = move(withPlayers(), P1, [4]);
  assert.equal(plain.last?.kind, "joke");
  assert.equal(plain.quiz, null);
  assert.equal(boardView(plain, P2, T0).last?.joke?.a, JOKES.find((j) => j.q === plain.last?.joke?.q)?.a, "a plain joke shows its answer");
  assert.doesNotMatch(plain.last?.text ?? "", /punchline/);
  plain = move(plain, P2, [4]);
  assert.equal(plain.quiz, null);
  assert.equal(plain.jokeCursor, 2);
  plain = move(plain, P3, [4]);
  assert.ok(plain.quiz, "the 3rd joke starts a guess");
  assert.equal(JOKES[plain.quiz?.joke ?? -1].q, plain.last?.joke?.q, "the guess is on the joke just told");

  // Snow Fox moves 4 onto the joke at r1-4.
  let state = move(quizNext(withPlayers()), P1, [4]);
  assert.equal(state.last?.kind, "joke");
  assert.ok(state.quiz);
  assert.equal(state.quiz.endsAt, T0 + QUIZ_MS);
  assert.equal(currentPlayer(state)?.id, P2, "the guess never blocks the next turn");
  const view = boardView(state, P2, T0);
  assert.equal(view.quiz?.choices.length, 3);
  const told = JOKES[state.quiz.joke];
  assert.equal(view.quiz?.q, told.q);
  assert.ok(view.quiz?.choices.includes(told.a));
  assert.equal(view.last?.joke?.a, "", "the punchline stays hidden until the reveal");
  const right = state.quiz.order.indexOf(0);
  const wrong = (right + 1) % 3;
  // One answer each. Bad picks are refused.
  state = answerQuiz(state, P2, right, T0 + 1000);
  throwsBoard(() => answerQuiz(state, P2, wrong, T0 + 1200), /already picked/);
  throwsBoard(() => answerQuiz(state, P3, 7, T0 + 1200), /three/);
  assert.equal(boardView(state, P2, T0).quiz?.mine, right);
  assert.deepEqual(boardView(state, null, T0).quiz?.answered, [P2]);
  // Turns keep going while the guess is open.
  state = rolls(state, P2, [3]);
  state = answerQuiz(state, P3, wrong, T0 + 2000);
  // Too late after 10 seconds.
  throwsBoard(() => answerQuiz(state, P1, right, T0 + QUIZ_MS), /Too late/);
  // Time's up: Ice Owl was right and moves 1 square, ignoring what is there.
  const before = player(state, P2).pos;
  assert.equal(needsTick(state, T0 + QUIZ_MS), true);
  state = tick(state, T0 + QUIZ_MS);
  assert.equal(state.quiz, null);
  assert.equal(player(state, P2).pos, SPACES[before].next[0]);
  assert.equal(player(state, P3).pos, START, "a wrong pick doesn't move");
  assert.equal(state.reveal?.a, told.a);
  assert.deepEqual(state.reveal?.winners.map((w) => w.id), [P2]);
  assert.equal(state.turnTotal, 3, "the reveal leaves the turn alone");
  assert.equal(boardView(state, P2, T0).reveal?.a, told.a);
  // When everyone answers, it reveals at once.
  let quick = move(quizNext(withPlayers()), P1, [4]);
  const r = quick.quiz?.order.indexOf(0) ?? 0;
  quick = answerQuiz(quick, P1, r, T0 + 10);
  quick = answerQuiz(quick, P2, r, T0 + 20);
  assert.ok(quick.quiz);
  quick = answerQuiz(quick, P3, (r + 1) % 3, T0 + 30);
  assert.equal(quick.quiz, null);
  assert.equal(quick.reveal?.winners.length, 2);
  // The bonus step ignores specials: from r1-10 onto the ladder square r1-11, no climb.
  let bonus = place(move(quizNext(withPlayers()), P1, [4]), P2, key("r1-10"));
  bonus = answerQuiz(bonus, P2, bonus.quiz?.order.indexOf(0) ?? 0, T0 + 5);
  bonus = closeQuiz(bonus);
  assert.equal(player(bonus, P2).pos, key("r1-11"));
  // No bonus step out of a fork.
  let atFork = place(move(quizNext(withPlayers()), P1, [4]), P3, key("r1-14"));
  atFork = answerQuiz(atFork, P3, atFork.quiz?.order.indexOf(0) ?? 0, T0 + 5);
  atFork = closeQuiz(atFork);
  assert.equal(player(atFork, P3).pos, key("r1-14"));
  assert.equal(atFork.reveal?.winners[0].moved, false);
  // A new joke closes an open guess first, so two never overlap.
  let twice = move(quizNext(withPlayers()), P1, [4]);
  const firstId = twice.quiz?.id;
  twice = move({ ...twice, jokeCursor: 5 }, P2, [4]);
  assert.equal(twice.reveal?.id, firstId);
  assert.notEqual(twice.quiz?.id, firstId);
  // A player leaving mid-guess drops their answer.
  let leave = move(quizNext(withPlayers()), P1, [4]);
  leave = answerQuiz(leave, P3, 0, T0 + 5);
  leave = removePlayer(leave, P3, T0 + 6);
  assert.deepEqual(Object.keys(leave.quiz?.answers ?? {}), []);
}

function testRemoveAndSkip() {
  let state = withPlayers();
  state = skipTurn(state);
  assert.equal(currentPlayer(state)?.id, P2);
  assert.equal(state.last?.kind, "skip");
  state = removePlayer(state, P2);
  assert.equal(currentPlayer(state)?.id, P3);
  state = removePlayer(state, P1);
  assert.equal(currentPlayer(state)?.id, P3);
  state = removePlayer(state, P3);
  assert.equal(currentPlayer(state), null);
  throwsBoard(() => removePlayer(state, P3), /left/);
  // Removing someone mid-push drops their total.
  let push = rolls(withPlayers(), P1, [4, 4]);
  push = removePlayer(push, P1);
  assert.equal(push.turnTotal, 0);
  assert.equal(currentPlayer(push)?.id, P2);
  assert.equal(boardView(push, null, T0).turnTotal, 0);
  // Removing a player stuck at a fork clears the fork.
  let fork = place(withPlayers(), P1, key("r1-12"));
  fork = move(fork, P1, [3]);
  assert.ok(fork.pending);
  fork = applyHost(fork, { action: "remove", playerId: P1 });
  assert.equal(fork.pending, null);
  assert.equal(currentPlayer(fork)?.id, P2);
  let tail = skipTurn(skipTurn(withPlayers()));
  tail = removePlayer(tail, P3);
  assert.equal(currentPlayer(tail)?.id, P1);
}

function testClockAndFinalRound() {
  let state = withPlayers();
  assert.equal(state.clockMinutes, DEFAULT_CLOCK_MINUTES);
  assert.equal(DEFAULT_CLOCK_MINUTES, 30);
  state = applyHost(state, { action: "clock", minutes: 20 });
  assert.equal(state.clockMinutes, 20);
  throwsBoard(() => applyHost(state, { action: "clock", minutes: 2 }), /between/);
  // The clock starts on the first roll, and can't be changed after that.
  state = rolls(state, P1, [3], T0);
  assert.equal(state.clockStart, T0);
  throwsBoard(() => applyHost(state, { action: "clock", minutes: 40 }), /already started/);
  const end = T0 + 20 * 60_000;
  assert.equal(needsTick({ ...state, turnSince: end }, end - 1), false);
  assert.equal(needsTick({ ...state, turnSince: end }, end), true);
  // Time's up while Snow Fox is mid-turn: a final round starts with Snow Fox, then Ice Owl, then Elf Nine.
  state = place(place(state, P2, key("r1-2"), 2), P3, key("r1-4"), 2);
  state = tick({ ...state, turnSince: end }, end);
  assert.deepEqual(state.finalLeft, [P1, P2, P3]);
  assert.equal(state.finalAt, end);
  assert.equal(state.phase, "playing");
  assert.deepEqual(boardView(state, null, end).finalLeft, ["Snow Fox", "Ice Owl", "Elf Nine"]);
  assert.equal(tick(state, end + 5000), state, "the final round starts once");
  // Snow Fox finishes this turn (a bust still counts as their turn).
  state = roll(state, P1, { random: die(1), now: end + 1000 });
  assert.deepEqual(state.finalLeft, [P2, P3]);
  state = skipTurn(state, { now: end + 2000 });
  assert.deepEqual(state.finalLeft, [P3]);
  // Elf Nine's last turn: nobody reached the North Pole. Ice Owl and Elf Nine tie on 2 gifts;
  // Elf Nine is further along, so Elf Nine wins.
  state = move(state, P3, [3], end + 3000);
  assert.equal(state.phase, "won");
  assert.equal(state.endReason, "gifts");
  assert.equal(state.winnerId, P3);
  assert.equal(state.endNote, "Nobody reached the North Pole. 2 players had 2 gifts; Elf Nine was furthest along.");
  assert.equal(state.last?.text, "Time's up! Elf Nine wins with 2 gifts.");
  assert.equal(state.last?.kind, "win");
  // Reaching the North Pole during the final round wins outright.
  let pole = place(withPlayers(), P2, key("r3-9"), 3);
  pole = rolls(pole, P1, [2], T0);
  pole = tick({ ...pole, turnSince: T0 + 30 * 60_000 }, T0 + 30 * 60_000);
  assert.ok(pole.finalLeft);
  pole = stop(pole, P1, { now: T0 + 30 * 60_000 + 1 });
  pole = move(pole, P2, [5], T0 + 30 * 60_000 + 2);
  assert.equal(pole.phase, "won");
  assert.equal(pole.endReason, "pole");
  assert.equal(pole.winnerId, P2);
  // A player leaving during the final round is crossed off; the last one leaving ends it.
  let leave = tick({ ...rolls(withPlayers(), P1, [2], T0), turnSince: T0 + 30 * 60_000 }, T0 + 30 * 60_000);
  leave = removePlayer(leave, P2, T0 + 30 * 60_000);
  assert.deepEqual(leave.finalLeft, [P1, P3]);
  // Most gifts wins outright when there is no tie.
  let most = place(leave, P3, key("r1-1"), 2);
  most = stop(most, P1, { now: T0 + 30 * 60_000 + 10 });
  most = skipTurn(most, { now: T0 + 30 * 60_000 + 20 });
  assert.equal(most.endReason, "gifts");
  assert.equal(most.winnerId, P3);
  assert.equal(most.endNote, "Nobody reached the North Pole. Elf Nine had 2 gifts, the most of anyone.");
  // Play again resets the clock and keeps the minutes.
  const again = applyHost(most, { action: "restart" });
  assert.equal(again.clockStart, null);
  assert.equal(again.finalLeft, null);
  assert.equal(again.clockMinutes, DEFAULT_CLOCK_MINUTES);
}

function testTurnTimer() {
  // No timer before the first roll: the host may still be waiting for people.
  let state = withPlayers();
  assert.equal(boardView(state, null, T0).turnDeadline, null);
  assert.equal(needsTick(state, T0 + 10 * TURN_MS), false);
  // Every action restarts the 20 seconds.
  state = rolls(state, P1, [4], T0);
  assert.equal(boardView(state, null, T0).turnDeadline, T0 + TURN_MS);
  state = rolls(state, P1, [3], T0 + 15_000);
  assert.equal(state.turnSince, T0 + 15_000);
  assert.equal(needsTick(state, T0 + 15_000 + TURN_MS - 1), false);
  // Out of time with a total: the server banks it, and the turn moves on.
  const banked = tick(state, T0 + 15_000 + TURN_MS);
  assert.equal(player(banked, P1).pos, key("r1-7"));
  assert.match(banked.last?.text ?? "", /^Out of time, so Snow Fox stops\. Moved 7\./);
  assert.equal(currentPlayer(banked)?.id, P2);
  assert.equal(banked.step, state.step + 1, "old clicks are refused after a timeout");
  assert.equal(banked.turnSince, T0 + 15_000 + TURN_MS, "the next player gets a fresh 20 seconds");
  // Out of time with nothing rolled: a 0 move, so a skip.
  const t1 = T0 + 15_000 + 2 * TURN_MS;
  const skipped = tick(banked, t1);
  assert.equal(player(skipped, P2).pos, START);
  assert.equal(skipped.last?.text, "Ice Owl ran out of time. No move this turn.");
  assert.equal(currentPlayer(skipped)?.id, P3);
  // At a fork the server takes the cozy path.
  let fork = rolls(place(withPlayers(), P1, key("r1-12")), P1, [4], T0);
  fork = stop(fork, P1, { now: T0 });
  assert.ok(fork.pending);
  fork = tick(fork, T0 + TURN_MS);
  assert.equal(fork.pending, null);
  assert.equal(player(fork, P1).pos, key("ca-1"));
  // The Grinch has its own 30 seconds; the turn timer waits.
  let grinch = place(place(withPlayers(), P2, key("r1-1"), 2), P3, key("r1-1"));
  grinch = move(grinch, P1, [4, 4], T0);
  assert.ok(grinch.grinch);
  assert.equal(turnDeadline(grinch), null);
  assert.equal(needsTick(grinch, T0 + TURN_MS + 1), false);
  // Removing the current player gives the next one a fresh 20 seconds.
  const left = removePlayer(rolls(withPlayers(), P1, [3], T0), P1, T0 + 9000);
  assert.equal(left.turnSince, T0 + 9000);
}

function testSimulation() {
  // The game-length simulation runs the real engine. Every game ends, and a 30-minute clock
  // never lets one run much past 30 minutes plus a final round.
  for (let seed = 1; seed <= 20; seed += 1) {
    const free = playGame(6, seed, null);
    assert.ok(free.minutes > 3 && free.minutes < 90, `${free.minutes}`);
    const timed = playGame(12, seed, 30, 1.6);
    assert.ok(timed.minutes < 30 + 8, `${timed.minutes}`);
    if (timed.byClock) assert.ok(timed.finalRoundMinutes > 0);
  }
}

function testFullGameEnds() {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let game = 0; game < 5; game += 1) {
    let state = withPlayers();
    let now = T0;
    for (let turn = 0; turn < 20000 && state.phase === "playing"; turn += 1) {
      now += 500;
      state = tick(state, now);
      if (state.quiz && random() < 0.5) {
        const who = state.players.find((p) => state.quiz?.answers[p.id] === undefined);
        if (who) state = answerQuiz(state, who.id, Math.floor(random() * 3), now);
      }
      if (state.pending) {
        state = applyHost(state, { action: "choose", route: random() < 0.5 ? "icy" : "cozy" }, { now, random });
        continue;
      }
      if (state.grinch) {
        const targets = state.players.filter((p) => p.id !== state.grinch?.playerId && p.gifts > 0);
        state = applyHost(state, { action: "steal", victimId: targets[0].id }, { now, random });
        continue;
      }
      const current = currentPlayer(state);
      assert.ok(current);
      // Push a little: stop at 8 or more.
      state = state.turnTotal >= 8 ? stop(state, current.id, { now, random }) : roll(state, current.id, { now, random });
      assert.ok(isBoardState(state));
      for (const p of state.players) assert.ok(p.gifts >= 0);
    }
    assert.equal(state.phase, "won");
    const winner = player(state, state.winnerId ?? "");
    assert.ok(winner.gifts >= GIFTS_TO_FINISH);
    assert.equal(winner.pos, FINISH);
  }
}

/** Random numbers in order, then 0.01 forever. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => (i < values.length ? values[i++] : 0.01);
}

/** The elf is due on the very next turn change. */
const elfNext = (state: BoardState): BoardState => ({ ...state, elfCount: 0, elfCountdown: 1 });

function testElf() {
  const ladder = SPACES.find((space) => space.kind === "ladder" && previousOf(space.index).length === 1);
  assert.ok(ladder, "a ladder with one square before it");
  const before = previousOf(ladder.index)[0];
  let state = elfNext(place(withPlayers(), P1, before, 1));

  // Never mid-turn: rolling without stopping doesn't bring the elf.
  const mid = rolls(state, P1, [3, 4]);
  assert.equal(mid.elf, null, "no elf in the middle of a turn");
  assert.equal(mid.elfCountdown, 1);

  // Snow Fox is snowed in, the turn passes, and the elf strikes between turns.
  state = roll(state, P1, { random: seq(0.01, 0.01, 0.01, 0.2), now: T0 });
  assert.equal(currentPlayer(state)?.id, P2);
  assert.ok(state.elf, "the elf strikes between turns");
  const elf = state.elf;
  assert.equal(elf.target.id, P1);
  assert.equal(elf.from, before);
  assert.equal(elf.to, ladder.index);
  assert.equal(elf.delta, 1);
  assert.equal(elf.text, "The elf yeeted Snow Fox forward 1!");
  assert.equal(elf.endsAt, T0 + ELF_MS);
  assert.equal(elf.shuffle[elf.shuffle.length - 1], P1, "the spotlight lands on the target");
  assert.equal(player(state, P1).pos, ladder.index, "the candy cane does nothing when the elf drops you on it");
  assert.equal(player(state, P1).gifts, 1);
  assert.equal(state.elfCount, 1);
  assert.ok(state.elfCountdown != null && state.elfCountdown >= ELF_MIN_GAP && state.elfCountdown <= ELF_MAX_GAP);

  // Everything freezes: no actions, no turn timer, and the clocks stand still.
  assert.throws(() => roll(state, P2, { random: die(3), now: T0 + 1000 }), (err: unknown) => err instanceof BoardError && err.status === 409);
  assert.equal(turnDeadline(state), null);
  const v0 = boardView(state, null, T0);
  const v3 = boardView(state, null, T0 + 3000);
  assert.ok(v3.elf, "the view shows the elf");
  assert.equal((v3.clock.endsAt ?? 0) - (T0 + 3000), (v0.clock.endsAt ?? 0) - T0, "the game clock is paused");
  assert.equal((v3.turnDeadline ?? 0) - (T0 + 3000), (v0.turnDeadline ?? 0) - T0, "the turn timer is paused");
  assert.equal(needsTick(state, T0 + ELF_MS - 1), false);
  assert.equal(tick(state, T0 + ELF_MS - 1), state, "nothing changes until the elf is done");

  // After 5 seconds the elf leaves: the clocks shift so no time was lost, and Ice Owl plays on.
  assert.equal(needsTick(state, T0 + ELF_MS), true);
  const settled = tick(state, T0 + ELF_MS);
  assert.equal(settled.elf, null);
  assert.equal(settled.last?.kind, "elf");
  assert.equal(settled.last?.text, elf.text);
  assert.equal(settled.clockStart, (state.clockStart ?? 0) + ELF_MS);
  assert.equal(settled.turnSince, (state.turnSince ?? 0) + ELF_MS);
  assert.equal(boardView(settled, null, T0 + ELF_MS).clock.endsAt, v0.clock.endsAt! + ELF_MS);
  assert.equal(boardView(settled, null, T0 + ELF_MS).turnDeadline, v0.turnDeadline! + ELF_MS);
  const after = roll(settled, P2, { random: die(3), now: T0 + ELF_MS + 10 });
  assert.equal(after.turnTotal, 3);

  // Back moves, and the elf never goes below the start or into the North Pole, from any square.
  for (const space of SPACES) {
    if (space.index === FINISH) continue;
    for (const size of [0.01, 0.4, 0.9]) {
      for (const dir of [0.2, 0.8]) {
        const board = elfNext(place(withPlayers(), P1, space.index, 2));
        const next = roll(board, P1, { random: seq(0.01, 0.01, size, dir), now: T0 });
        const strike = next.elf;
        assert.ok(strike, `elf from ${space.key}`);
        assert.notEqual(strike.to, FINISH, `never into the North Pole from ${space.key}`);
        assert.ok(strike.to >= START && strike.to < SPACES.length);
        assert.ok(Math.abs(strike.delta) <= 3);
        assert.equal(player(next, P1).pos, strike.to);
        assert.equal(player(next, P1).gifts, 2);
        if (space.index === START) assert.ok(strike.delta >= 0, "the start only goes forward");
      }
    }
  }
  const back = roll(elfNext(place(withPlayers(), P1, ladder.index, 0)), P1, { random: seq(0.01, 0.01, 0.9, 0.8), now: T0 });
  assert.equal(back.elf?.delta, -3);
  assert.equal(back.elf?.text, "The elf yeeted Snow Fox back 3!");

  // At most 3 a game, every 4 to 6 turns, in real games.
  let elves = 0;
  for (let g = 0; g < 200; g += 1) {
    const game = playGame(12, 1000 + g, 30);
    assert.ok(game.elves <= ELF_MAX_PER_GAME, "at most 3 elves a game");
    elves += game.elves;
  }
  assert.ok(elves > 0, "the elf shows up in real games");
}

testBoardShape();
testJokes();
testJokeDeck();
testTrees();
testJoin();
testValidator();
testPushYourLuck();
testBust();
testRaces();
testLaddersSlidesFinish();
testGrinch();
testGrinchMissAndLadder();
testBumping();
testPunchline();
testRemoveAndSkip();
testClockAndFinalRound();
testTurnTimer();
testSimulation();
testFullGameEnds();
testElf();
console.log("winter board tests passed");

import assert from "node:assert/strict";

import { playGame } from "./simulate";
import { hazardAt, HAZARDS, isPresent, JOKES, PRESENTS, RULE_LINE, TRACK_LENGTH, validateTrack } from "./board";
import {
  applyHost,
  boardView,
  BoardError,
  ELF_MAX_PER_GAME,
  ELF_MS,
  freshBoard,
  isBoardState,
  joinBoard,
  loadBoard,
  needsTick,
  parseHostAction,
  pick,
  resolveRound,
  ROUND_MS,
  SHOW_MS,
  tick,
  armItem,
  type BoardState,
  type BoardPlayer,
} from "./logic";

const T0 = 1_000_000;
const ids = ["a", "b", "c", "d"];
const fixed = (x: number) => () => x;

function race(n = 3, patch: Partial<BoardState> = {}): BoardState {
  let s = freshBoard();
  for (let i = 0; i < n; i += 1) s = joinBoard(s, { playerId: ids[i], name: `Racer ${i + 1}`, tree: null }, i);
  s = applyHost(s, { action: "start" }, { now: T0 });
  // Keep the elf out of the way unless a test wants it.
  return { ...s, elfCount: ELF_MAX_PER_GAME, ...patch };
}

function setPlayers(s: BoardState, edits: Record<string, Partial<BoardPlayer>>): BoardState {
  return { ...s, players: s.players.map((p) => ({ ...p, ...(edits[p.id] ?? {}) })) };
}

const player = (s: BoardState, id: string) => s.players.find((p) => p.id === id)!;
const firstHazard = HAZARDS[0].at;

const tests: Record<string, () => void> = {
  "track is fair and the rules line is one line"() {
    assert.deepEqual(validateTrack(), []);
    assert.ok(HAZARDS.length >= 10 && PRESENTS.length >= 6);
    assert.ok(!RULE_LINE.includes("\n"));
    assert.ok(JOKES.length >= 20);
  },

  "start: everyone at the line at speed 1, a 15 second round"() {
    const s = race(3);
    assert.equal(s.phase, "pick");
    assert.equal(s.round, 1);
    assert.equal(s.roundEndsAt, T0 + ROUND_MS);
    assert.ok(s.players.every((p) => p.pos === 0 && p.speed === 1));
    assert.throws(() => applyHost(freshBoard(), { action: "start" }, { now: T0 }), BoardError);
  },

  "simultaneous resolve: nobody moves until the last pick, then all move at once"() {
    let s = race(3);
    s = pick(s, "a", "up", 1, { now: T0 + 1000 });
    s = pick(s, "b", "hold", 1, { now: T0 + 2000 });
    assert.equal(s.phase, "pick");
    assert.ok(s.players.every((p) => p.pos === 0));
    // Picks are secret: the view only says who picked.
    const v = boardView(s, "c", T0 + 2000);
    assert.equal(JSON.stringify(v.players).includes("\"up\""), false);
    assert.deepEqual(v.players.map((p) => p.picked), [true, true, false]);
    // Changing your mind is fine before the round goes.
    s = pick(s, "b", "up", 1, { now: T0 + 2500 });
    s = pick(s, "c", "down", 1, { now: T0 + 3000, random: fixed(0.5) });
    assert.equal(s.phase, "show");
    assert.deepEqual(s.players.map((p) => [p.speed, p.pos]), [[2, 2], [2, 2], [1, 1]]);
    assert.equal(s.showUntil, T0 + 3000 + SHOW_MS);
    assert.throws(() => pick(s, "a", "up", 1, { now: T0 + 3100 }), BoardError);
  },

  "idle players HOLD when the round runs out"() {
    let s = race(3);
    s = pick(s, "a", "up", 1, { now: T0 + 1000 });
    assert.equal(needsTick(s, T0 + ROUND_MS - 1), false);
    assert.equal(needsTick(s, T0 + ROUND_MS), true);
    s = tick(s, T0 + ROUND_MS, fixed(0.5));
    assert.equal(s.phase, "show");
    assert.deepEqual(s.players.map((p) => [p.speed, p.pos]), [[2, 2], [1, 1], [1, 1]]);
    // The show ends and the next round starts on its own.
    s = tick(s, T0 + ROUND_MS + SHOW_MS, fixed(0.5));
    assert.equal(s.phase, "pick");
    assert.equal(s.round, 2);
    assert.equal(s.roundEndsAt, T0 + ROUND_MS + SHOW_MS + ROUND_MS);
  },

  "host GO ends the round early with stragglers holding"() {
    let s = race(2);
    s = applyHost(s, parseHostAction({ action: "go" }), { now: T0 + 500, random: fixed(0.5) });
    assert.equal(s.phase, "show");
    assert.deepEqual(s.players.map((p) => p.pos), [1, 1]);
  },

  "spin out: passing a hazard at speed 4+ stops you on it, speed 1, joke shown"() {
    let s = race(2);
    s = setPlayers(s, { a: { pos: firstHazard - 2, speed: 3 }, b: { pos: firstHazard - 2, speed: 2 } });
    s = pick(s, "a", "up", 1, { now: T0 + 1000 });
    s = pick(s, "b", "up", 1, { now: T0 + 1500, random: fixed(0) });
    assert.equal(player(s, "a").pos, firstHazard);
    assert.equal(player(s, "a").speed, 1);
    // Speed 3 drives straight over the same hazard.
    assert.equal(player(s, "b").pos, firstHazard + 1);
    assert.equal(player(s, "b").speed, 3);
    assert.equal(s.result?.kind, "spin");
    assert.equal(s.result?.title, "SPIN OUT!");
    assert.ok(JOKES.some((j) => s.result!.line.includes(j.a)));
    assert.deepEqual(s.result?.moves.find((m) => m.id === "a"), { id: "a", from: firstHazard - 2, to: firstHazard, spun: true });
  },

  "presents: drive through one with empty hands to get an item, one at a time"() {
    const present = PRESENTS.find((p) => p > 3 && !hazardAt(p - 1))!;
    let s = race(2);
    s = setPlayers(s, { a: { pos: present - 1, speed: 1 }, b: { pos: present - 1, speed: 1, item: "coal" } });
    s = pick(s, "a", "hold", 1, { now: T0 });
    s = pick(s, "b", "hold", 1, { now: T0, random: fixed(0) });
    assert.ok(isPresent(present));
    assert.equal(player(s, "a").item, "snowball");
    assert.equal(player(s, "b").item, "coal");
    assert.throws(() => armItem(race(2), "a", true, 1, { now: T0 }), BoardError);
  },

  "snowball: the nearest sleigh ahead loses 2 speed"() {
    let s = race(3);
    s = setPlayers(s, { a: { pos: 0, speed: 1, item: "snowball" }, b: { pos: 2, speed: 3 }, c: { pos: 4, speed: 3 } });
    s = armItem(s, "a", true, 1, { now: T0 });
    s = pick(s, "a", "hold", 1, { now: T0 });
    s = pick(s, "b", "up", 1, { now: T0 });
    s = pick(s, "c", "up", 1, { now: T0, random: fixed(0.9) });
    assert.equal(player(s, "b").speed, 2); // 3, +1, -2
    assert.equal(player(s, "c").speed, 4);
    assert.equal(player(s, "a").item, null);
    assert.equal(s.result?.kind, "snowball");
  },

  "candy cane boost: +3 squares after the move, with no spin out"() {
    let s = race(2);
    s = setPlayers(s, { a: { pos: firstHazard - 1, speed: 1, item: "boost" } });
    s = armItem(s, "a", true, 1, { now: T0 });
    s = pick(s, "a", "hold", 1, { now: T0 });
    s = pick(s, "b", "hold", 1, { now: T0, random: fixed(0.9) });
    assert.equal(player(s, "a").pos, firstHazard + 3);
    assert.equal(player(s, "a").speed, 1);
    assert.equal(s.result?.kind, "boost");
  },

  "coal: dropped behind you, the next sleigh to pass spins out, then it's gone"() {
    let s = race(2);
    s = setPlayers(s, { a: { pos: 5, speed: 1, item: "coal" }, b: { pos: 1, speed: 1 } });
    s = armItem(s, "a", true, 1, { now: T0 });
    s = pick(s, "a", "hold", 1, { now: T0 });
    s = pick(s, "b", "hold", 1, { now: T0, random: fixed(0.9) });
    assert.deepEqual(s.coal, [4]);
    s = tick(s, s.showUntil!, fixed(0.9));
    s = setPlayers(s, { b: { speed: 2 } });
    s = pick(s, "a", "hold", s.round, { now: s.roundEndsAt! - 1000 });
    s = pick(s, "b", "up", s.round, { now: s.roundEndsAt! - 1000, random: fixed(0.9) });
    // b went 2 -> speed 3 from square 2, so passes 4: spins out at speed 1 on the coal.
    assert.equal(player(s, "b").pos, 4);
    assert.equal(player(s, "b").speed, 1);
    assert.deepEqual(s.coal, []);
    assert.equal(s.result?.kind, "spin");
  },

  "elf: strikes every few rounds, never the same sleigh twice, at most 3 a game"() {
    let s = race(4, { elfCount: 0, elfCountdown: 1 });
    const hit = new Set<string>();
    let strikes = 0;
    let now = T0;
    for (let i = 0; i < 40 && s.phase !== "won"; i += 1) {
      s = tick(s, (now = s.roundEndsAt!), Math.random);
      if (s.phase === "show") s = tick(s, (now = s.showUntil!), Math.random);
      if (s.phase === "elf") {
        strikes += 1;
        assert.ok(!hit.has(s.elf!.target.id));
        hit.add(s.elf!.target.id);
        assert.ok(Math.abs(s.elf!.delta) <= 3);
        assert.equal(s.elf!.endsAt, now + ELF_MS);
        assert.equal(player(s, s.elf!.target.id).pos, s.elf!.to);
        s = tick(s, s.elf!.endsAt, Math.random);
        assert.equal(s.phase, "pick");
      }
      // Stop everyone from finishing so the elf has time.
      s = setPlayers(s, Object.fromEntries(s.players.map((p) => [p.id, { pos: Math.min(p.pos, 20) }])));
    }
    assert.equal(strikes, ELF_MAX_PER_GAME);
    assert.equal(s.elfCount, ELF_MAX_PER_GAME);
  },

  "elf never strikes in the final lap"() {
    let s = race(3, { elfCount: 0, elfCountdown: 1 });
    s = setPlayers(s, { a: { pos: TRACK_LENGTH - 1, speed: 2 } });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.equal(s.finalLap, true);
    s = tick(s, s.showUntil!, fixed(0.1));
    assert.equal(s.phase, "pick");
    assert.equal(s.elf, null);
  },

  "final lap: the first sleigh to the Pole starts one more round, and the farthest wins"() {
    let s = race(3);
    s = setPlayers(s, { a: { pos: TRACK_LENGTH - 2, speed: 3 }, b: { pos: TRACK_LENGTH - 5, speed: 3 } });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.equal(s.finalLap, true);
    assert.equal(s.phase, "show");
    assert.equal(s.result?.kind, "final");
    s = tick(s, s.showUntil!, fixed(0.9));
    assert.equal(s.phase, "pick");
    s = setPlayers(s, { b: { item: "boost" } });
    s = armItem(s, "b", true, s.round, { now: s.roundEndsAt! - 5000 });
    s = pick(s, "b", "up", s.round, { now: s.roundEndsAt! - 5000 });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.equal(s.phase, "won");
    assert.equal(s.winnerId, "b"); // a coasts to 209, b goes speed 4 plus a boost to 210
    assert.equal(s.endReason, "pole");
    assert.equal(s.result?.kind, "win");
    assert.equal(needsTick(s, Date.now() + 1e9), false);
  },

  "30 minute cap: when the clock runs out, the farthest sleigh wins"() {
    let s = race(3);
    s = setPlayers(s, { b: { pos: 40 }, c: { pos: 39 } });
    const end = T0 + 30 * 60_000;
    s = { ...s, roundEndsAt: end };
    s = tick(s, end, fixed(0.9));
    assert.equal(s.phase, "won");
    assert.equal(s.endReason, "time");
    assert.equal(s.winnerId, "b");
  },

  "host restart keeps players at the line; clear empties; bad actions are refused"() {
    let s = race(2);
    s = setPlayers(s, { a: { pos: 50, item: "coal", speed: 4 } });
    const r = applyHost(s, { action: "restart" });
    assert.equal(r.phase, "lobby");
    assert.ok(r.players.every((p) => p.pos === 0 && p.speed === 1 && p.item === null));
    assert.equal(applyHost(s, { action: "clear" }).players.length, 0);
    assert.throws(() => parseHostAction({ action: "roll" }), BoardError);
    assert.throws(() => applyHost(s, { action: "clock", minutes: 20 }), BoardError);
  },

  "join: names checked, duplicates refused, sleigh colors unique"() {
    let s = freshBoard();
    s = joinBoard(s, { playerId: "a", name: "  Snow   Fox ", tree: null }, 1);
    assert.equal(s.players[0].name, "Snow Fox");
    assert.throws(() => joinBoard(s, { playerId: "b", name: "snow fox", tree: null }, 2), BoardError);
    assert.throws(() => joinBoard(s, { playerId: "b", name: "  ", tree: null }, 2), BoardError);
    s = joinBoard(s, { playerId: "b", name: "Ice Owl", tree: s.players[0].tree }, 2);
    assert.notEqual(s.players[0].tree, s.players[1].tree);
  },

  "old saved games load as a fresh Sleigh Kart"() {
    assert.equal(isBoardState({ v: 1, revision: 3 }), false);
    assert.deepEqual(loadBoard({ v: 1, revision: 3, players: [] }), freshBoard());
    const s = race(2);
    assert.deepEqual(loadBoard(JSON.stringify(s)), s);
  },

  "one round resolves the same way twice (no hidden state)"() {
    const s = pick(race(2), "a", "up", 1, { now: T0 });
    const x = resolveRound(s, T0 + 1, fixed(0.3));
    const y = resolveRound(s, T0 + 1, fixed(0.3));
    assert.deepEqual(x, y);
  },

  "12 players finish inside 30 minutes, median 15 to 20, p90 under 25"() {
    const mins = Array.from({ length: 300 }, (_, i) => playGame(12, i + 1).minutes).sort((a, b) => a - b);
    const median = mins[150];
    const p90 = mins[270];
    assert.ok(median >= 15 && median <= 20, `median ${median}`);
    assert.ok(p90 < 25, `p90 ${p90}`);
    assert.ok(mins[mins.length - 1] < 30);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL - ${name}`);
    console.log(error);
  }
}
if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
console.log(`all ${Object.keys(tests).length} passed`);

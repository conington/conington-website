import assert from "node:assert/strict";

import { playGame } from "./simulate";
import { hazardAt, HAZARDS, isPresent, JOKES, PRESENTS, RULE_LINE, TRACK_LENGTH, validateTrack } from "./board";
import {
  ALL_PICKED_GRACE_MS,
  applyHost,
  boardView,
  DUCK_MS,
  duck,
  ELF_VOTE_MS,
  steer,
  tallyElf,
  throwSnowball,
  THROW_SHOW_MS,
  THROW_HOLD_MS,
  voteElf,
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
  LATE_VOTE_MS,
  SHOW_MS,
  tick,
  armItem,
  allPicked,
  clearBoard,
  IDLE_AFTER_ROUNDS,
  type BoardState,
  type BoardPlayer,
  type ElfStrike,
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
const H0 = HAZARDS[0];
const firstHazard = H0.at;
const hazardLane = H0.lanes[0];
const safeLane = ([0, 1, 2] as const).find((l) => !H0.lanes.includes(l))!;
/** Everyone has picked: the round waits a moment for steering, then goes. */
const settle = (s: BoardState, random = fixed(0.9)) => (s.phase === "pick" ? tick(s, s.roundEndsAt!, random) : s);

const tests: Record<string, () => void> = {
  "big moment: every round names someone; quiet rounds go to the biggest mover"() {
    let s = race(2);
    // Far from any hazard or present, nobody throws: the biggest mover gets the card.
    const open = Array.from({ length: 200 }, (_, i) => i + 5).find((at) => !HAZARDS.some((h) => Math.abs(h.at - at) < 12) && !PRESENTS.some((p) => Math.abs(p.at - at) < 12))!;
    s = setPlayers(s, { a: { pos: open, speed: 3, lane: 0 }, b: { pos: open + 1, speed: 1, lane: 2 } });
    s = pick(s, "a", "up", 1, { now: T0 + 1000 });
    s = pick(s, "b", "hold", 1, { now: T0 + 1500 });
    s = settle(s);
    assert.equal(s.result?.kind, "lead");
    s = tick(s, s.showUntil!, fixed(0.9));
    s = setPlayers(s, { a: { pos: open + 20, speed: 2, lane: 0 }, b: { pos: open + 10, speed: 1, lane: 2 } });
    s = pick(s, "a", "up", s.round, { now: s.roundEndsAt! - ROUND_MS + 500 });
    s = pick(s, "b", "hold", s.round, { now: s.roundEndsAt! - ROUND_MS + 600 });
    s = settle(s);
    assert.equal(s.result?.kind, "zoom");
    assert.equal(s.result?.title, "RACER 1 ZOOMS!");
    assert.match(s.result!.line, /^Up 3 spaces and still in front\.$/);
  },

  "big moment: a snowball hit this round gets the card, with both names"() {
    let s = race(2);
    s = setPlayers(s, { a: { item: "snowball", pos: 30 }, b: { pos: 31 } });
    s = throwSnowball(s, "a", "b", 1, { now: T0 + 1000 });
    s = pick(s, "a", "hold", 1, { now: T0 + 1100 });
    s = pick(s, "b", "hold", 1, { now: T0 + 1200 });
    s = settle(s);
    assert.equal(s.result?.kind, "hit");
    assert.equal(s.result?.title, "RACER 2 GOT SNOWBALLED!");
    assert.equal(s.result?.line, "Racer 1 hit Racer 2. Minus 2 speed!");
  },

  "boost: the move is marked so the big screen draws a streak; restart keeps the room id"() {
    let s = race(2);
    s = setPlayers(s, { a: { item: "boost", pos: 40, lane: 0 } });
    s = armItem(s, "a", true, 1, { now: T0 + 500 });
    s = pick(s, "a", "up", 1, { now: T0 + 600 });
    s = pick(s, "b", "up", 1, { now: T0 + 700 });
    s = settle(s);
    assert.equal(s.result?.moves.find((m) => m.id === "a")?.boosted, true);
    assert.equal(s.result?.moves.find((m) => m.id === "b")?.boosted, undefined);
    const epoch = 12345;
    assert.equal(applyHost({ ...s, epoch, phase: "won" }, { action: "restart" }).epoch, epoch);
  },

  "track is fair and the rules line is one line"() {
    assert.deepEqual(validateTrack(), []);
    assert.ok(HAZARDS.length >= 10 && PRESENTS.length >= 6);
    assert.ok(HAZARDS.every((h) => h.lanes.length >= 1 && h.lanes.length <= 2));
    assert.ok(!RULE_LINE.includes("\n"));
    assert.ok(JOKES.length >= 20);
  },

  "start: everyone at the line at speed 1 across the 3 lanes, a 15 second round"() {
    const s = race(3);
    assert.equal(s.phase, "pick");
    assert.equal(s.round, 1);
    assert.equal(s.roundEndsAt, T0 + ROUND_MS);
    assert.ok(s.players.every((p) => p.pos === 0 && p.speed === 1));
    assert.deepEqual(s.players.map((p) => p.lane).sort(), [0, 1, 2]);
    assert.throws(() => applyHost(freshBoard(), { action: "start" }, { now: T0 }), BoardError);
  },

  "simultaneous resolve: nobody moves until the last pick, then all move at once after a steering moment"() {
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
    assert.equal(s.phase, "pick");
    assert.equal(s.roundEndsAt, T0 + 3000 + ALL_PICKED_GRACE_MS);
    s = tick(s, T0 + 3000 + ALL_PICKED_GRACE_MS, fixed(0.5));
    assert.equal(s.phase, "show");
    assert.deepEqual(s.players.map((p) => [p.speed, p.pos]), [[2, 2], [2, 2], [1, 1]]);
    assert.equal(s.showUntil, T0 + 3000 + ALL_PICKED_GRACE_MS + SHOW_MS);
    assert.throws(() => pick(s, "a", "up", 1, { now: T0 + 6100 }), BoardError);
  },

  "idle players HOLD when the round runs out"() {
    let s = race(3);
    s = pick(s, "a", "up", 1, { now: T0 + 1000 });
    assert.equal(needsTick(s, T0 + ROUND_MS - 1), false);
    assert.equal(needsTick(s, T0 + ROUND_MS), true);
    s = tick(s, T0 + ROUND_MS, fixed(0.5));
    assert.equal(s.phase, "show");
    assert.deepEqual(s.players.map((p) => [p.speed, p.pos]), [[2, 2], [1, 1], [1, 1]]);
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

  "lanes: steer left and right any time in the round, never off the road"() {
    let s = race(2);
    assert.equal(player(s, "a").lane, 1);
    s = steer(s, "a", { dir: -1 }, 1, { now: T0 + 100 });
    assert.equal(player(s, "a").lane, 0);
    s = steer(s, "a", { dir: -1 }, 1, { now: T0 + 200 });
    assert.equal(player(s, "a").lane, 0);
    s = pick(s, "a", "up", 1, { now: T0 + 300 });
    // Still steerable after picking, until the round goes.
    s = steer(s, "a", { dir: 1 }, 1, { now: T0 + 400 });
    s = steer(s, "a", { dir: 1 }, 1, { now: T0 + 500 });
    s = steer(s, "a", { dir: 1 }, 1, { now: T0 + 600 });
    assert.equal(player(s, "a").lane, 2);
    assert.throws(() => steer(s, "a", { dir: 2 }, 1, { now: T0 + 700 }), BoardError);
    assert.throws(() => steer(s, "a", { dir: 1 }, 2, { now: T0 + 700 }), BoardError);
    s = pick(s, "b", "hold", 1, { now: T0 + 650 });
    // The last pick ends the round at once: steering is over.
    assert.equal(s.roundEndsAt, T0 + 650);
    s = settle(s);
    assert.throws(() => steer(s, "a", { dir: -1 }, 1, { now: s.showUntil! - 10 }), BoardError);
  },

  "lanes: a hazard only spins out sleighs in its lane, at speed 4+"() {
    let s = race(3);
    s = setPlayers(s, {
      a: { pos: firstHazard - 2, speed: 3, lane: hazardLane },
      b: { pos: firstHazard - 2, speed: 3, lane: safeLane },
      c: { pos: firstHazard - 2, speed: 2, lane: hazardLane },
    });
    s = pick(s, "a", "up", 1, { now: T0 + 1000 });
    s = pick(s, "b", "up", 1, { now: T0 + 1000 });
    s = pick(s, "c", "up", 1, { now: T0 + 1500 });
    s = settle(s, fixed(0));
    assert.equal(player(s, "a").pos, firstHazard);
    assert.equal(player(s, "a").speed, 1);
    // Same speed, other lane: drives right past.
    assert.equal(player(s, "b").pos, firstHazard + 2);
    assert.equal(player(s, "b").speed, 4);
    // Speed 3 drives straight over it, even in its lane.
    assert.equal(player(s, "c").pos, firstHazard + 1);
    assert.equal(s.result?.kind, "spin");
    assert.equal(s.result?.title, "SPIN OUT!");
    assert.ok(JOKES.some((j) => s.result!.line.includes(j.a)));
    assert.deepEqual(s.result?.moves.find((m) => m.id === "a"), { id: "a", from: firstHazard - 2, to: firstHazard, spun: true });
  },

  "lanes: steering out of the hazard's lane before the round goes saves you"() {
    let s = race(1);
    s = setPlayers(s, { a: { pos: firstHazard - 2, speed: 4, lane: hazardLane } });
    s = steer(s, "a", { lane: safeLane }, 1, { now: T0 + 1000 });
    s = pick(s, "a", "hold", 1, { now: T0 + 2000 });
    s = settle(s);
    assert.equal(player(s, "a").pos, firstHazard + 2);
    assert.equal(player(s, "a").speed, 4);
  },

  "presents: drive through one in its lane with empty hands to get an item"() {
    const present = PRESENTS.find((p) => p.at > 3 && !hazardAt(p.at - 1))!;
    const other = ([0, 1, 2] as const).find((l) => l !== present.lane)!;
    let s = race(3);
    s = setPlayers(s, {
      a: { pos: present.at - 1, speed: 1, lane: present.lane },
      b: { pos: present.at - 1, speed: 1, lane: present.lane, item: "coal" },
      c: { pos: present.at - 1, speed: 1, lane: other },
    });
    s = pick(s, "a", "hold", 1, { now: T0 });
    s = pick(s, "b", "hold", 1, { now: T0 });
    s = pick(s, "c", "hold", 1, { now: T0 });
    s = settle(s, fixed(0));
    assert.ok(isPresent(present.at, present.lane));
    assert.equal(player(s, "a").item, "snowball");
    assert.equal(player(s, "b").item, "coal");
    assert.equal(player(s, "c").item, null);
    assert.throws(() => armItem(race(2), "a", true, 1, { now: T0 }), BoardError);
  },

  "aim: throw a snowball at any sleigh; it lands after 2 seconds for -2 speed"() {
    let s = race(3);
    s = setPlayers(s, { a: { item: "snowball" }, c: { pos: 30, speed: 4 } });
    assert.throws(() => armItem(s, "a", true, 1, { now: T0 }), BoardError);
    assert.throws(() => throwSnowball(s, "a", "a", 1, { now: T0 }), BoardError);
    assert.throws(() => throwSnowball(s, "b", "c", 1, { now: T0 }), BoardError);
    s = throwSnowball(s, "a", "c", 1, { now: T0 + 1000 });
    assert.equal(player(s, "a").item, null);
    assert.equal(s.throws.length, 1);
    assert.equal(s.throws[0].until, T0 + 1000 + DUCK_MS);
    // In the air: no hit yet, and the host view shows it.
    assert.equal(player(s, "c").speed, 4);
    assert.equal(boardView(s, null, T0 + 1500).throws.length, 1);
    s = tick(s, T0 + 1000 + DUCK_MS, fixed(0.9));
    assert.equal(s.phase, "pick");
    assert.equal(player(s, "c").speed, 2);
    assert.equal(s.throws[0].settled, true);
    // The host banner keeps it a moment after it lands, then it's gone.
    assert.equal(boardView(s, null, T0 + 1000 + DUCK_MS + 1000).throws.length, 1);
    assert.equal(boardView(s, null, T0 + 1000 + DUCK_MS + THROW_SHOW_MS + 1).throws.length, 0);
  },

  "duck: clicking DUCK! in time dodges; too late does nothing"() {
    let s = race(3);
    s = setPlayers(s, { a: { item: "snowball" }, b: { item: "snowball" }, c: { speed: 5 } });
    s = throwSnowball(s, "a", "c", 1, { now: T0 + 1000 });
    assert.throws(() => duck(s, "b", { now: T0 + 1100 }), BoardError);
    s = duck(s, "c", { now: T0 + 1000 + DUCK_MS - 1 });
    s = tick(s, T0 + 1000 + DUCK_MS, fixed(0.9));
    assert.equal(player(s, "c").speed, 5);
    assert.equal(s.throws[0].ducked, true);
    s = throwSnowball(s, "b", "c", 1, { now: T0 + 4000 });
    assert.throws(() => duck(s, "c", { now: T0 + 4000 + DUCK_MS }), BoardError);
    s = tick(s, T0 + 4000 + DUCK_MS, fixed(0.9));
    assert.equal(player(s, "c").speed, 3);
  },

  "aim: the round never ends with a snowball in the air"() {
    let s = race(2);
    s = setPlayers(s, { a: { item: "snowball" }, b: { speed: 3 } });
    const late = s.roundEndsAt! - 500;
    s = throwSnowball(s, "a", "b", 1, { now: late });
    assert.ok(s.roundEndsAt! >= late + DUCK_MS + THROW_HOLD_MS);
    // Everyone picking right after doesn't cut the snowball short either.
    s = pick(s, "a", "hold", 1, { now: late + 50 });
    s = pick(s, "b", "hold", 1, { now: late + 60 });
    assert.ok(s.roundEndsAt! >= late + DUCK_MS + THROW_HOLD_MS);
    // Host GO waits for it to land too.
    s = applyHost(s, { action: "go" }, { now: late + 100 });
    assert.equal(s.phase, "pick");
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.equal(s.phase, "show");
    assert.equal(player(s, "b").speed, 1);
  },

  "candy cane boost: +3 squares after the move, with no spin out"() {
    let s = race(2);
    s = setPlayers(s, { a: { pos: firstHazard - 1, speed: 1, item: "boost", lane: hazardLane } });
    s = armItem(s, "a", true, 1, { now: T0 });
    s = pick(s, "a", "hold", 1, { now: T0 });
    s = pick(s, "b", "hold", 1, { now: T0 });
    s = settle(s);
    assert.equal(player(s, "a").pos, firstHazard + 3);
    assert.equal(player(s, "a").speed, 1);
    assert.equal(s.result?.kind, "boost");
  },

  "coal: dropped behind you in your lane, the next sleigh through that lane spins out"() {
    let s = race(3);
    s = setPlayers(s, { a: { pos: 5, speed: 1, item: "coal", lane: 0 }, b: { pos: 1, speed: 1, lane: 0 }, c: { pos: 1, speed: 1, lane: 2 } });
    s = armItem(s, "a", true, 1, { now: T0 });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.deepEqual(s.coal, [{ at: 4, lane: 0 }]);
    s = tick(s, s.showUntil!, fixed(0.9));
    s = setPlayers(s, { b: { speed: 2 }, c: { speed: 2 } });
    s = pick(s, "b", "up", s.round, { now: s.roundEndsAt! - 1000 });
    s = pick(s, "c", "up", s.round, { now: s.roundEndsAt! - 1000 });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    // b went speed 3 from square 2 in lane 0, so hits the coal on 4. c in lane 2 drives by.
    assert.equal(player(s, "b").pos, 4);
    assert.equal(player(s, "b").speed, 1);
    assert.equal(player(s, "c").pos, 5);
    assert.deepEqual(s.coal, []);
    assert.equal(s.result?.kind, "spin");
  },

  "elf vote: 5 seconds to vote, most votes gets shoved back"() {
    let s = race(4, { elfCount: 0, elfCountdown: 1 });
    s = setPlayers(s, { a: { pos: 20 }, b: { pos: 20 }, c: { pos: 20 }, d: { pos: 20 } });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    s = tick(s, s.showUntil!, fixed(0.9));
    assert.equal(s.phase, "elf");
    const at = s.elf!.at;
    assert.equal(s.elf!.voteEndsAt, at + ELF_VOTE_MS);
    assert.equal(s.elf!.target, null);
    s = voteElf(s, "a", "b", { now: at + 100 });
    s = voteElf(s, "c", "b", { now: at + 200 });
    s = voteElf(s, "d", "a", { now: at + 300 });
    s = voteElf(s, "d", "c", { now: at + 400 }); // changed their mind
    assert.throws(() => voteElf(s, "a", "zz", { now: at + 500 }), BoardError);
    assert.equal(boardView(s, "d", at + 500).you?.vote, "c");
    // Still voting at the deadline itself: a click from the last instant is on its way.
    s = tick(s, at + ELF_VOTE_MS, fixed(0.99));
    assert.equal(s.elf!.target, null);
    s = voteElf(s, "d", "b", { now: at + ELF_VOTE_MS + 100 }); // clicked just before the end, arrived just after
    s = tick(s, at + ELF_VOTE_MS + LATE_VOTE_MS, fixed(0.99));
    assert.equal((s.elf as ElfStrike).target?.id, "b");
    assert.ok(s.elf!.delta < 0 && s.elf!.delta >= -3);
    assert.equal(player(s, "b").pos, s.elf!.to);
    assert.ok(s.elf!.text.includes("3 votes"));
    assert.match(s.elf!.text, /^The elf shoved Racer \d back \d spaces?! \(3 votes\)$/);
    assert.ok(/back 1 space!/.test(s.elf!.text) || /back [23] spaces!/.test(s.elf!.text));
    assert.throws(() => voteElf(s, "a", "c", { now: at + ELF_VOTE_MS + LATE_VOTE_MS + 10 }), BoardError);
    s = tick(s, s.elf!.endsAt, fixed(0.9));
    assert.equal(s.phase, "pick");
    assert.equal(s.elf, null);
  },

  "elf vote: a tie is broken at random, and no votes picks at random"() {
    const base = (() => {
      let s = race(3, { elfCount: 0, elfCountdown: 1 });
      s = tick(s, s.roundEndsAt!, fixed(0.9));
      return tick(s, s.showUntil!, fixed(0.9));
    })();
    const at = base.elf!.at;
    let tie = voteElf(base, "a", "b", { now: at + 1 });
    tie = voteElf(tie, "b", "c", { now: at + 2 });
    assert.equal(tallyElf(tie, fixed(0)).elf!.target?.id, "b");
    assert.equal(tallyElf(tie, fixed(0.99)).elf!.target?.id, "c");
    assert.equal(tallyElf(base, fixed(0)).elf!.target?.id, "a");
    assert.equal(tallyElf(base, fixed(0.99)).elf!.target?.id, "c");
  },

  "elf: never the same sleigh twice, at most 3 a game"() {
    let s = race(4, { elfCount: 0, elfCountdown: 1 });
    const hit = new Set<string>();
    let strikes = 0;
    for (let i = 0; i < 40 && s.phase !== "won"; i += 1) {
      s = tick(s, s.roundEndsAt!, Math.random);
      if (s.phase === "show") s = tick(s, s.showUntil!, Math.random);
      if (s.phase === "elf") {
        strikes += 1;
        assert.equal(s.elf!.eligible.some((id) => hit.has(id)), false);
        // Everyone votes for someone already shoved: not allowed.
        for (const id of hit) assert.throws(() => voteElf(s, "a", id, { now: s.elf!.at + 1 }), BoardError);
        s = tick(s, s.elf!.voteEndsAt + LATE_VOTE_MS, Math.random);
        assert.ok(!hit.has(s.elf!.target!.id));
        hit.add(s.elf!.target!.id);
        assert.equal(s.elf!.endsAt, s.elf!.voteEndsAt + ELF_MS - ELF_VOTE_MS);
        s = tick(s, s.elf!.endsAt, Math.random);
        assert.equal(s.phase, "pick");
      }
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
    s = setPlayers(s, { b: { item: "boost", lane: safeLane } });
    s = armItem(s, "b", true, s.round, { now: s.roundEndsAt! - 5000 });
    s = pick(s, "b", "up", s.round, { now: s.roundEndsAt! - 5000 });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.equal(s.phase, "won");
    assert.equal(s.winnerId, "b");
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

  "old saved games load as a fresh Sleigh Kart, never back at revision 0"() {
    assert.equal(isBoardState({ v: 2, revision: 3 }), false);
    const now = 5_000_000;
    const fresh = loadBoard({ v: 2, revision: 3, players: [] }, now);
    assert.equal(fresh.phase, "lobby");
    assert.equal(fresh.players.length, 0);
    assert.ok(fresh.revision >= now, "a lost board starts from the clock, so open screens accept it");
    assert.ok(fresh.epoch >= now, "and it is a new room");
    assert.ok(loadBoard(null, now).revision >= now);
    const s = race(2);
    assert.deepEqual(loadBoard(JSON.stringify(s)), s);
  },

  "reset room: nobody left, a newer room, revision keeps climbing"() {
    let s = race(3);
    s = { ...s, epoch: 7 };
    const r = clearBoard(s, 10);
    assert.equal(r.players.length, 0);
    assert.equal(r.phase, "lobby");
    assert.ok(r.epoch > 7);
    assert.equal(r.revision, s.revision + 1);
    const later = clearBoard(r, 5_000_000);
    assert.equal(later.epoch, 5_000_000);
    assert.equal(boardView(later, null, 1).epoch, 5_000_000);
  },

  "items arm once: a second click never switches them off"() {
    let s = race(2);
    s = setPlayers(s, { a: { item: "boost" } });
    s = armItem(s, "a", true, 1, { now: T0 + 100 });
    assert.deepEqual(s.using, ["a"]);
    s = armItem(s, "a", true, 1, { now: T0 + 200 });
    assert.deepEqual(s.using, ["a"]);
    s = armItem(s, "a", false, 1, { now: T0 + 300 });
    assert.deepEqual(s.using, ["a"], "still armed");
  },

  "steer to a lane by number (clicks resent after a busy board land in the same place)"() {
    let s = race(2);
    s = steer(s, "a", { lane: 0 }, 1, { now: T0 + 10 });
    s = steer(s, "a", { lane: 0 }, 1, { now: T0 + 20 });
    assert.equal(player(s, "a").lane, 0);
  },

  "idle players: after 2 rounds with no click they HOLD and the round doesn't wait for them"() {
    let s = race(3);
    for (let r = 0; r < IDLE_AFTER_ROUNDS; r += 1) {
      s = pick(s, "a", "up", s.round, { now: s.roundEndsAt! - 100 });
      s = tick(s, s.roundEndsAt!, fixed(0.9));
      s = tick(s, s.showUntil!, fixed(0.9));
    }
    const view = boardView(s, null, s.roundEndsAt! - 1);
    assert.deepEqual(view.players.map((p) => p.idle), [false, true, true]);
    const startsAt = s.roundEndsAt! - 18_000;
    const check = pick(s, "a", "hold", s.round, { now: startsAt + 1000 });
    assert.ok(allPicked(check), "only the active player is waited for");
    assert.equal(check.roundEndsAt, startsAt + 1000 + ALL_PICKED_GRACE_MS);
    // An idle player who clicks again is back in (and now the round waits for them too).
    s = steer(s, "b", { dir: 1 }, s.round, { now: startsAt + 500 });
    s = pick(s, "a", "hold", s.round, { now: startsAt + 1000 });
    assert.equal(allPicked(s), false);
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    s = tick(s, s.showUntil!, fixed(0.9));
    assert.equal(boardView(s, null, s.roundEndsAt! - 1).players.find((p) => p.id === "b")!.idle, false);
    // Nobody here at all: the timer still ends the round.
    let empty = race(2);
    empty = { ...empty, missed: { a: 2, b: 2 } };
    assert.equal(allPicked(empty), false);
  },

  "a stale round comes back with a code the screens retry on"() {
    let s = race(2);
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    try {
      pick(s, "a", "up", 1, { now: s.showUntil! - 10 });
      assert.fail("should refuse");
    } catch (error) {
      assert.ok(error instanceof BoardError);
      assert.equal(error.status, 409);
      assert.equal(error.code, "round");
    }
  },

  "one round resolves the same way twice (no hidden state)"() {
    const s = pick(race(2), "a", "up", 1, { now: T0 });
    const x = resolveRound(s, T0 + 1, fixed(0.3));
    const y = resolveRound(s, T0 + 1, fixed(0.3));
    assert.deepEqual(x, y);
  },

  "12 players race about 30 minutes: median 25 to 30, p90 under 30, the clock caps it"() {
    const mins = Array.from({ length: 300 }, (_, i) => playGame(12, i + 1).minutes).sort((a, b) => a - b);
    const median = mins[150];
    const p90 = mins[270];
    assert.ok(median >= 25 && median <= 30, `median ${median}`);
    assert.ok(p90 < 30, `p90 ${p90}`);
    // The 30 minute clock is the hard cap: a game can only run past it by the last round's reveal.
    assert.ok(mins[mins.length - 1] < 31, `max ${mins[mins.length - 1]}`);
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

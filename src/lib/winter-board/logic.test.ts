import assert from "node:assert/strict";

import { playGame } from "./simulate";
import { testModeAllowed } from "./test-mode";
import { FORKS, hazardAt, HAZARDS, isPresent, JOKES, PRESENTS, RULE_LINE, SHORTCUT_BONUS, TRACK_LENGTH, validateTrack } from "./board";
import {
  ALL_PICKED_GRACE_MS,
  STUCK_LIMIT,
  bumpGap,
  ITEM_LINE,
  lossLine,
  shortcutSpinLine,
  spinOutLine,
  HAZARD_SPOKEN,
  spaces,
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
  MOVE_MS,
  REVEAL_MS,
  showMsFor,
  resultCards,
  tick,
  armItem,
  allPicked,
  lockedInTally,
  playerFieldTally,
  NOTICE_MS,
  forkAhead,
  BOOST_SQUARES,
  clearBoard,
  IDLE_AFTER_ROUNDS,
  chooseRoute,
  EVENT_KINDS,
  eventLine,
  isYeti,
  itemFor,
  applyTest,
  applyPlayerMove,
  BUMP_COOLDOWN_ROUNDS,
  forkCopy,
  yetiCopy,
  BUMP_VICTIM_COOLDOWN_ROUNDS,
  YETI_DELAY_MS,
  type EventKind,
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
  // Same for surprise events.
  return { ...s, elfCount: ELF_MAX_PER_GAME, nextEventRound: 10_000, ...patch };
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

function allCards(s: BoardState) {
  assert.ok(s.result, "expected a result");
  return resultCards(s.result);
}
function cardKinds(s: BoardState) {
  return allCards(s).map((c) => c.kind);
}


/** A stretch of road with no hazard or fork for 30 squares. */
const openSpot = () => Array.from({ length: 300 }, (_, i) => i + 5).find((at) => !HAZARDS.some((h) => h.at > at - 3 && h.at < at + 30) && !FORKS.some((f) => f > at - 3 && f <= at + 30))!;
const withEvent = (s: BoardState, kind: EventKind, lane: 0 | 1 | 2 | null = null): BoardState => ({ ...s, event: { kind, round: s.round, at: T0, lane, presents: [] } });

const tests: Record<string, () => void> = {
  "click order: a steer made in a round always counts for that round; only the speed click locks"() {
    const at = openSpot();
    const start = () => setPlayers(race(2), { a: { pos: at, speed: 2, lane: 1 }, b: { pos: at + 10, speed: 2, lane: 1 } });
    const lanesAfter = (s: BoardState) => (s.phase === "pick" ? settle(s) : s);
    // 1) steer, then speed (separate clicks), and that speed is the last pick: the round goes at once, with the steer.
    let s = start();
    s = pick(s, "b", "hold", 1, { now: T0 + 100 });
    s = steer(s, "a", { lane: 0 }, 1, { now: T0 + 200 });
    assert.equal(s.phase, "pick", "a steer never locks the round");
    s = pick(s, "a", "hold", 1, { now: T0 + 300 });
    assert.equal(lanesAfter(s).round, 1);
    assert.equal(player(lanesAfter(s), "a").lane, 0);
    // 2) the speed click carries the steer in the same request (what the player screen sends): applied before the lock.
    s = start();
    s = pick(s, "b", "hold", 1, { now: T0 + 100 });
    s = applyPlayerMove(s, "a", { round: 1, lane: 2, choice: "up" }, { now: T0 + 300 });
    assert.equal(player(lanesAfter(s), "a").lane, 2);
    // 3) speed first, then steer while the round is still open: the steer counts.
    s = start();
    s = pick(s, "a", "hold", 1, { now: T0 + 100 });
    s = steer(s, "a", { lane: 0 }, 1, { now: T0 + 200 });
    s = pick(s, "b", "hold", 1, { now: T0 + 300 });
    assert.equal(player(lanesAfter(s), "a").lane, 0);
    // 4) no steer at all: the lane carries over (straight on).
    s = start();
    s = pick(s, "a", "hold", 1, { now: T0 + 100 });
    s = pick(s, "b", "hold", 1, { now: T0 + 200 });
    s = lanesAfter(s);
    assert.equal(player(s, "a").lane, 1);
    // 5) a steer that arrives after the round closed is refused (code "round") and never lands in the next round.
    const next = tick(s, s.showUntil!, fixed(0.9));
    assert.equal(next.phase, "pick");
    assert.throws(() => steer(next, "a", { lane: 2 }, 1, { now: next.roundEndsAt! - ROUND_MS + 50 }), (e: unknown) => e instanceof BoardError && e.code === "round");
    assert.equal(player(next, "a").lane, 1);
    // 6) several steers in one round: the last one wins.
    s = start();
    s = steer(s, "a", { lane: 0 }, 1, { now: T0 + 100 });
    s = steer(s, "a", { lane: 2 }, 1, { now: T0 + 150 });
    s = pick(s, "b", "hold", 1, { now: T0 + 200 });
    s = applyPlayerMove(s, "a", { round: 1, choice: "hold" }, { now: T0 + 300 });
    assert.equal(player(lanesAfter(s), "a").lane, 2);
  },

  "click order at a fork: the pick counts for its round, before or with the speed click"() {
    const fork = FORKS[0];
    const start = () => setPlayers(race(2), { a: { pos: fork - 2, speed: 3, lane: 0 }, b: { pos: 2, speed: 1, lane: 2 } });
    const routeOf = (s: BoardState) => settle(s, fixed(0.9)).result?.moves.find((m) => m.id === "a")?.route;
    // Fork pick, then the last speed click.
    let s = start();
    s = pick(s, "b", "hold", 1, { now: T0 + 100 });
    s = chooseRoute(s, "a", "short", 1, { now: T0 + 200 });
    assert.equal(s.phase, "pick", "a fork pick never locks the round");
    s = pick(s, "a", "hold", 1, { now: T0 + 300 });
    assert.equal(routeOf(s), "short");
    // Fork pick inside the speed click's request.
    s = start();
    s = pick(s, "b", "hold", 1, { now: T0 + 100 });
    s = applyPlayerMove(s, "a", { round: 1, route: "short", choice: "hold" }, { now: T0 + 300 });
    assert.equal(routeOf(s), "short");
    // Speed first, fork pick after (round still open).
    s = start();
    s = pick(s, "a", "hold", 1, { now: T0 + 100 });
    s = chooseRoute(s, "a", "short", 1, { now: T0 + 200 });
    s = pick(s, "b", "hold", 1, { now: T0 + 300 });
    assert.equal(routeOf(s), "short");
    // No fork pick: SAFE ROAD.
    s = start();
    s = pick(s, "a", "hold", 1, { now: T0 + 100 });
    s = pick(s, "b", "hold", 1, { now: T0 + 200 });
    assert.equal(routeOf(s), "safe");
    // Too late: refused, and nothing carries into the next round.
    s = settle(s, fixed(0.9));
    const next = tick(s, s.showUntil!, fixed(0.9));
    assert.throws(() => chooseRoute(next, "a", "short", 1, { now: next.roundEndsAt! - ROUND_MS + 50 }), (e: unknown) => e instanceof BoardError && e.code === "round");
    assert.deepEqual(next.routes, {});
  },

  "test mode: a snowball or an event on demand on previews; production ignores it"() {
    let s = race(3);
    assert.equal(testModeAllowed({ VERCEL_ENV: "production" }), false);
    assert.equal(testModeAllowed({ VERCEL_ENV: "preview" }), true);
    assert.equal(testModeAllowed({}), true);
    // Production: the exact same board comes back, nothing thrown, no event.
    const prod = applyTest(s, "snowball", { now: T0 + 100, allowed: testModeAllowed({ VERCEL_ENV: "production" }) });
    assert.equal(prod, s);
    assert.equal(applyTest(s, "yeti", { now: T0 + 100, allowed: false }), s);
    // Preview: a snowball at the sleigh asked for, so its driver gets DUCK!
    s = applyTest(s, "snowball", { now: T0 + 100, allowed: true, targetId: "b" });
    assert.equal(s.throws.length, 1);
    assert.equal(s.throws[0].to.id, "b");
    assert.equal(boardView(s, "b", T0 + 200).throws[0].until, T0 + 100 + DUCK_MS);
    s = duck(s, "b", { now: T0 + 1000 });
    assert.equal(s.throws[0].ducked, true);
    // And YETI CROSSING right now: the card, then a snowball at everyone.
    s = applyTest(s, "yeti", { now: T0 + 2000, allowed: true });
    assert.equal(s.event?.kind, "yeti");
    assert.equal(s.event?.round, s.round);
    assert.equal(s.throws.filter(isYeti).length, 3);
    assert.throws(() => applyTest(s, "nope", { now: T0 + 2100, allowed: true }), BoardError);
  },

  "test mode: SHIELD drop and SHORTCUT win / spin out on demand; production ignores both"() {
    const fork = FORKS[0];
    for (const what of ["shield", "shortcut-win", "shortcut-spin"] as const) {
      const s = race(3);
      assert.equal(applyTest(s, what, { now: T0 + 100, allowed: testModeAllowed({ VERCEL_ENV: "production" }), targetId: "b" }), s, `${what} is ignored in production`);
    }
    let s = applyTest(race(3), "shield", { now: T0 + 100, allowed: true, targetId: "b" });
    assert.equal(player(s, "b").item, "shield");
    assert.equal(player(s, "a").item, null);
    assert.equal(s.notice?.title, "SHIELD DROP!");
    assert.ok(s.notice?.line.includes("Racer 2"));
    assert.equal(s.notice?.until, T0 + 100 + NOTICE_MS);
    const shown = boardView(s, null, T0 + 200);
    assert.equal(shown.notice?.title, "SHIELD DROP!");
    assert.equal(boardView(s, null, s.notice!.until + 1).notice, null);
    for (const [what, spun] of [["shortcut-win", false], ["shortcut-spin", true]] as const) {
      s = applyTest(race(3), what, { now: T0 + 100, allowed: true, targetId: "a" });
      assert.equal(player(s, "a").pos, fork - 1);
      assert.equal(s.routes.a, "short");
      assert.ok(s.roundEndsAt! <= T0 + 4100);
      // Even the unluckiest and luckiest dice can't change it.
      const out = tick(s, s.roundEndsAt!, fixed(spun ? 0.99 : 0));
      const mine = out.result!.moves.find((m) => m.id === "a")!;
      assert.equal(mine.spun, spun, what);
      assert.equal(mine.to, spun ? fork : fork - 1 + player(s, "a").speed + SHORTCUT_BONUS, what);
      assert.equal(out.testShortcut, null);
    }
  },

  "yeti copy: none ducked, some ducked and all ducked each read right, singular and plural"() {
    const noDuckLine = (c: { line: string }) => assert.ok(!/ducked in time|Everyone else|other sleigh/i.test(c.line), c.line);
    // Nobody ducked: no "ducked in time" line at all.
    noDuckLine(yetiCopy(["Alpha"], 1));
    assert.equal(yetiCopy(["Alpha"], 1).title, "THE YETI GOT ALPHA!");
    assert.equal(yetiCopy(["Alpha"], 1).line, "Alpha loses 2 speed.");
    noDuckLine(yetiCopy(["Alpha", "Beta"], 2));
    assert.equal(yetiCopy(["Alpha", "Beta"], 2).title, "THE YETI GOT EVERYONE!");
    assert.equal(yetiCopy(["Alpha", "Beta"], 2).line, "Every sleigh loses 2 speed.");
    noDuckLine(yetiCopy(["A", "B", "C", "D", "E"], 5));
    // Some ducked: the one who did, or everyone else who did.
    assert.equal(yetiCopy(["Alpha"], 2).line, "Alpha loses 2 speed. The other sleigh ducked in time.");
    assert.equal(yetiCopy(["Alpha"], 3).line, "Alpha loses 2 speed. Everyone else ducked in time.");
    assert.equal(yetiCopy(["Alpha", "Beta"], 4).title, "THE YETI GOT 2 SLEIGHS!");
    assert.equal(yetiCopy(["Alpha", "Beta"], 4).line, "Alpha and Beta lose 2 speed. Everyone else ducked in time.");
    assert.equal(yetiCopy(["Alpha"], 2, true).line, "Alpha loses 2 speed. The other sleigh dodged it.");
    // All ducked.
    assert.equal(yetiCopy([], 1).title, "NOBODY GOT HIT!");
    assert.equal(yetiCopy([], 1).line, "The yeti's snowball sailed right over.");
    assert.equal(yetiCopy([], 3).line, "Everyone ducked the yeti's snowballs.");
    // And through a real round: nobody ducked reads without the line.
    let s = race(3, { nextEventRound: 99 });
    s = applyTest(s, "yeti", { now: T0 + 100, allowed: true });
    s = setPlayers(s, { a: { pos: openSpot(), speed: 1 }, b: { pos: openSpot(), speed: 1 }, c: { pos: openSpot(), speed: 1 } });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.equal(s.result?.kind, "yeti");
    assert.equal(s.result?.title, "THE YETI GOT EVERYONE!");
    assert.ok(!s.result?.line.includes("ducked in time"), s.result?.line);
  },

  "fork copy: one line per road, singular and plural, never 'played it safe'"() {
    assert.deepEqual(forkCopy([], ["Alpha"]), { title: "SAFE ROAD!", line: "Alpha took the safe road." });
    assert.equal(forkCopy([], ["Alpha", "Beta"]).line, "Alpha and Beta took the safe road.");
    assert.equal(forkCopy([], ["Alpha", "Beta", "Gamma"]).line, "Alpha, Beta and Gamma took the safe road.");
    assert.equal(forkCopy([], ["A", "B", "C", "D"]).line, "A, B and 2 more took the safe road.");
    assert.deepEqual(forkCopy(["Alpha"], []), { title: "SHORTCUT!", line: "Alpha took the shortcut." });
    assert.equal(forkCopy(["Alpha"], ["Beta"]).line, "Alpha took the shortcut. Beta took the safe road.");
    assert.equal(forkCopy(["Alpha", "Beta"], ["Gamma"]).line, "Alpha and Beta took the shortcut. Gamma took the safe road.");
    assert.equal(forkCopy(["Alpha", "Beta"], ["Gamma", "Delta"]).line, "Alpha and Beta took the shortcut. Gamma and Delta took the safe road.");
    assert.equal(forkCopy(["A", "B", "C"], []).line, "A, B and C took the shortcut.");
    assert.equal(shortcutSpinLine(["Alpha"]), "Alpha took the shortcut and spun out.");
    assert.equal(shortcutSpinLine(["Alpha", "Beta"]), "Alpha and Beta took the shortcut and spun out.");
    assert.equal(HAZARD_SPOKEN.ice, "ice");
    assert.equal(HAZARD_SPOKEN.drift, "a snowdrift");
    assert.equal(spinOutLine(["Alpha"], "ice"), "Alpha hit ice and spun out.");
    assert.equal(spinOutLine(["Alpha", "Charlie"], "ice"), "Alpha and Charlie hit ice and spun out.");
    assert.equal(spinOutLine(["Alpha"], "drift"), "Alpha hit a snowdrift and spun out.");
    assert.equal(spinOutLine(["Alpha", "Beta"], "coal"), "Alpha and Beta hit coal and spun out.");
    assert.ok(!/trouble/i.test(spinOutLine(["Alpha", "Charlie"], "ice")));
    for (const c of [forkCopy([], ["A"]), forkCopy(["A"], ["B", "C"])]) assert.ok(!/played it safe|went for it/i.test(c.line), c.line);
  },

  "copy: one unit (space/spaces) and one hit line (loses N speed), no squares or minus anywhere"() {
    assert.equal(spaces(1), "1 space");
    assert.equal(spaces(2), "2 spaces");
    assert.equal(lossLine(["Frost"], 2), "Frost loses 2 speed.");
    assert.equal(lossLine(["Frost", "Holly"], 2), "Frost and Holly lose 2 speed.");
    assert.equal(lossLine(["A", "B", "C"], 2), "A, B and C lose 2 speed.");
    assert.equal(lossLine(["A", "B"], 2, true), "Every sleigh loses 2 speed.");
    const texts = [...Object.values(ITEM_LINE), ...(["blizzard", "stampede", "candy", "krampus", "yeti"] as const).map((kind) => eventLine({ kind, lane: 1 })), RULE_LINE];
    for (const t of texts) assert.ok(!/squares?\b|minus|\+\d|-\d/i.test(t), t);
    assert.equal(ITEM_LINE.boost, "Zoom ahead 3 spaces, no spin out.");
    assert.equal(eventLine({ kind: "krampus", lane: 1 }), "The last 3 sleighs zoom ahead 2 spaces.");
  },

  "events: the first surprise comes in round 3, then every 2 or 3 rounds, never the same twice in a row"() {
    let s = race(4, { nextEventRound: 3 });
    const seen: { round: number; kind: string }[] = [];
    for (let i = 0; i < 30 && s.phase !== "won"; i += 1) {
      s = settle(s, Math.random);
      s = tick(s, s.showUntil ?? s.roundEndsAt!, Math.random);
      if (s.phase === "pick" && s.event?.round === s.round) seen.push({ round: s.round, kind: s.event.kind });
      s = setPlayers(s, Object.fromEntries(ids.map((id) => [id, { pos: 10, speed: 1 }])));
    }
    assert.equal(seen[0].round, 3);
    for (let i = 1; i < seen.length; i += 1) {
      assert.ok([2, 3].includes(seen[i].round - seen[i - 1].round), `gap ${seen[i].round - seen[i - 1].round}`);
      assert.notEqual(seen[i].kind, seen[i - 1].kind);
    }
    assert.ok(seen.length >= 8);
    for (const kind of EVENT_KINDS) assert.ok(!eventLine({ kind, lane: 0 }).includes("\n") && eventLine({ kind, lane: 0 }).length <= 60, kind);
  },

  "events: BLIZZARD caps the move at 3 (no spin outs), speed comes back after"() {
    let s = race(1);
    s = setPlayers(s, { a: { pos: firstHazard - 2, speed: 5, lane: hazardLane } });
    s = withEvent(s, "blizzard");
    s = pick(s, "a", "hold", 1, { now: T0 + 500 });
    s = settle(s);
    assert.equal(player(s, "a").pos, firstHazard + 1);
    assert.equal(player(s, "a").speed, 5);
    assert.equal(s.result?.moves[0].spun, false);
  },

  "events: REINDEER STAMPEDE costs 2 speed in its lane only"() {
    let s = race(2);
    const at = openSpot();
    s = setPlayers(s, { a: { pos: at, speed: 3, lane: 0 }, b: { pos: at, speed: 3, lane: 2 } });
    s = withEvent(s, "stampede", 0);
    s = pick(s, "a", "hold", 1, { now: T0 + 500 });
    s = pick(s, "b", "hold", 1, { now: T0 + 600 });
    s = settle(s);
    assert.equal(player(s, "a").speed, 1);
    assert.equal(player(s, "a").pos, at + 1);
    assert.equal(player(s, "b").speed, 3);
    assert.equal(player(s, "b").pos, at + 3);
  },

  "events: CANDY RUSH presents hand out items; KRAMPUS pushes the last 3 on 2 squares"() {
    let s = race(1);
    const at = openSpot();
    s = setPlayers(s, { a: { pos: at, speed: 2, lane: 1, item: null } });
    s = { ...withEvent(s, "candy"), event: { kind: "candy", round: 1, at: T0, lane: null, presents: [{ at: at + 2, lane: 1 }] } };
    s = pick(s, "a", "hold", 1, { now: T0 + 500 });
    s = settle(s);
    assert.ok(player(s, "a").item, "picked up an extra present");

    let k = race(4);
    k = setPlayers(k, { a: { pos: at + 9, speed: 1, lane: 0 }, b: { pos: at + 6, speed: 1, lane: 1 }, c: { pos: at + 3, speed: 1, lane: 2 }, d: { pos: at, speed: 1, lane: 0 } });
    k = withEvent(k, "krampus");
    for (const id of ids) k = pick(k, id, "hold", 1, { now: T0 + 500 });
    k = settle(k);
    assert.deepEqual(ids.map((id) => player(k, id).pos), [at + 10, at + 9, at + 6, at + 3]);
    assert.equal(k.result?.kind, "krampus");
  },

  "events: YETI CROSSING throws at everyone after the card; DUCK! saves you"() {
    let s = race(3, { nextEventRound: 2 });
    s = settle(s, fixed(0.99)); // EVENT_KINDS index from random: 0.99 -> last kind (yeti)
    const start = s.showUntil!;
    s = tick(s, start, fixed(0.99));
    assert.equal(s.event?.kind, "yeti");
    const yetis = s.throws.filter(isYeti);
    assert.equal(yetis.length, 3);
    assert.ok(yetis.every((t) => t.at === start + YETI_DELAY_MS && t.until === t.at + DUCK_MS));
    s = setPlayers(s, { a: { speed: 3 }, b: { speed: 3 }, c: { speed: 3 } });
    s = duck(s, "a", { now: start + YETI_DELAY_MS + 1000 });
    for (const id of ["a", "b", "c"]) s = pick(s, id, "up", s.round, { now: start + 3000 });
    // The round waits for the snowballs to land.
    assert.ok(s.roundEndsAt! >= start + YETI_DELAY_MS + DUCK_MS);
    s = settle(s);
    assert.equal(s.result?.kind, "yeti");
    assert.match(s.result!.title, /^THE YETI GOT 2 SLEIGHS!$/);
    assert.equal(player(s, "a").speed, 4);
    assert.equal(player(s, "b").speed, 2);
  },

  "forks: SHORTCUT gains squares or spins you out; SAFE ROAD is the default; only at a fork"() {
    const fork = FORKS[0];
    let s = race(3);
    s = setPlayers(s, { a: { pos: fork - 2, speed: 3, lane: 0 }, b: { pos: fork - 2, speed: 3, lane: 1 }, c: { pos: 2, speed: 1, lane: 2 } });
    assert.equal(boardView(s, "a").you?.fork, true);
    assert.equal(boardView(s, "c").you?.fork, false);
    assert.throws(() => chooseRoute(s, "c", "short", 1, { now: T0 + 100 }), BoardError);
    s = chooseRoute(s, "a", "short", 1, { now: T0 + 200 });
    for (const id of ["a", "b", "c"]) s = pick(s, id, "hold", 1, { now: T0 + 500 });
    const lucky = settle(s, fixed(0.9));
    assert.equal(player(lucky, "a").pos, fork + 1 + SHORTCUT_BONUS);
    assert.equal(player(lucky, "b").pos, fork + 1);
    assert.equal(lucky.result?.moves.find((m) => m.id === "a")?.route, "short");
    assert.equal(lucky.result?.moves.find((m) => m.id === "b")?.route, "safe");
    assert.equal(lucky.result?.moves.find((m) => m.id === "c")?.route, undefined);
    const unlucky = settle(s, fixed(0.1));
    assert.equal(player(unlucky, "a").pos, fork);
    assert.equal(player(unlucky, "a").speed, 1);
    assert.equal(unlucky.result?.kind, "spin");
  },

  "items: SWAP trades places with the sleigh just ahead; FREEZE stops the leader"() {
    const at = openSpot();
    let s = race(3);
    s = setPlayers(s, { a: { pos: at, speed: 1, lane: 0, item: "swap" }, b: { pos: at + 5, speed: 1, lane: 1 }, c: { pos: at + 9, speed: 1, lane: 2 } });
    s = armItem(s, "a", true, 1, { now: T0 + 100 });
    for (const id of ["a", "b", "c"]) s = pick(s, id, "hold", 1, { now: T0 + 500 });
    s = settle(s);
    assert.equal(player(s, "a").pos, at + 6);
    assert.equal(player(s, "b").pos, at + 1);
    assert.equal(s.result?.kind, "swap");

    let f = race(3);
    f = setPlayers(f, { a: { pos: at, speed: 1, lane: 0, item: "freeze" }, b: { pos: at + 5, speed: 2, lane: 1 }, c: { pos: at + 9, speed: 3, lane: 2 } });
    f = armItem(f, "a", true, 1, { now: T0 + 100 });
    for (const id of ["a", "b", "c"]) f = pick(f, id, "hold", 1, { now: T0 + 500 });
    f = settle(f);
    assert.equal(player(f, "c").pos, at + 9);
    assert.equal(player(f, "c").speed, 3);
    assert.equal(player(f, "b").pos, at + 7);
    assert.equal(f.result?.kind, "freeze");
    assert.equal(f.result?.title, "RACER 3 IS FROZEN!");
  },

  "items: SHIELD blocks the next snowball, or the next spin out, then it's gone"() {
    let s = race(2);
    s = setPlayers(s, { a: { item: "snowball", pos: 30 }, b: { pos: 31, speed: 3, item: "shield" } });
    s = throwSnowball(s, "a", "b", 1, { now: T0 + 500 });
    s = tick(s, T0 + 500 + DUCK_MS, fixed(0.9));
    assert.equal(player(s, "b").speed, 3);
    assert.equal(player(s, "b").item, null);
    assert.equal(s.throws[0].shielded, true);

    let h = race(1);
    h = setPlayers(h, { a: { pos: firstHazard - 2, speed: 5, lane: hazardLane, item: "shield" } });
    h = armItem(h, "a", true, 1, { now: T0 + 100 }); // always on: arming does nothing
    assert.deepEqual(h.using, []);
    h = pick(h, "a", "hold", 1, { now: T0 + 500 });
    h = settle(h);
    assert.equal(player(h, "a").pos, firstHazard + 3);
    assert.equal(player(h, "a").speed, 5);
    assert.equal(player(h, "a").item, null);
    assert.equal(h.result?.kind, "shield");
  },

  "items: the back of the pack gets the best ones, the leader mostly snowballs and coal"() {
    const count = (rank: number) => {
      const c: Record<string, number> = {};
      for (let i = 0; i < 1000; i += 1) {
        const item = itemFor(rank, () => (i + 0.5) / 1000);
        c[item] = (c[item] ?? 0) + 1;
      }
      return c;
    };
    const front = count(0);
    const back = count(1);
    assert.ok((front.snowball ?? 0) + (front.coal ?? 0) >= 700);
    assert.equal(front.swap ?? 0, 0);
    assert.equal(front.freeze ?? 0, 0);
    assert.ok((back.boost ?? 0) + (back.swap ?? 0) + (back.freeze ?? 0) + (back.shield ?? 0) >= 850);
  },

  "bumping: same lane, same square: the faster sleigh shoves the other back 1"() {
    const at = openSpot();
    let s = race(2);
    s = setPlayers(s, { a: { pos: at, speed: 4, lane: 1 }, b: { pos: at + 2, speed: 2, lane: 1 } });
    s = pick(s, "a", "hold", 1, { now: T0 + 500 });
    s = pick(s, "b", "hold", 1, { now: T0 + 600 });
    s = settle(s, fixed(0));
    assert.equal(player(s, "a").pos, at + 4);
    assert.equal(player(s, "b").pos, at + 3);
    assert.equal(s.result?.kind, "ram");
    assert.equal(s.result?.title, "RACER 1 RAMMED RACER 2!");
    assert.equal(s.result?.moves.find((m) => m.id === "b")?.rammed, true);
  },

  "bumping is a special moment: the same pair can't bump again for BUMP_COOLDOWN_ROUNDS rounds"() {
    let s = race(2);
    const collide = (random: () => number) => {
      const at = openSpot();
      s = setPlayers(s, { a: { pos: at, speed: 4, lane: 1 }, b: { pos: at + 2, speed: 2, lane: 1 } });
      s = pick(s, "a", "hold", s.round, { now: s.roundEndsAt! - ROUND_MS + 500 });
      s = pick(s, "b", "hold", s.round, { now: s.roundEndsAt! - ROUND_MS + 600 });
      s = settle(s, random);
      const bumped = s.result?.moves.find((m) => m.id === "b")?.rammed === true;
      assert.equal(player(s, "b").pos, at + (bumped ? 3 : 4));
      return bumped;
    };
    const next = () => {
      s = tick(s, s.showUntil!, fixed(0.9));
      // Skip any surprise event or elf so the next round is a plain pick.
      while (s.phase !== "pick") s = tick(s, (s.showUntil ?? s.elf?.endsAt ?? s.roundEndsAt ?? 0) + 1, fixed(0.9));
    };
    assert.equal(collide(fixed(0)), true);
    // The very next rounds: the same pair lines up again and again, and nothing happens (even with the luckiest roll).
    for (let i = 1; i < BUMP_COOLDOWN_ROUNDS; i += 1) {
      next();
      assert.equal(collide(fixed(0)), false, `round ${s.round} is still on cooldown`);
    }
    // After the cooldown they can bump again.
    next();
    assert.equal(collide(fixed(0)), true);
  },

  "bumping: a sleigh that was just shoved can't be shoved again for a few rounds, even by someone else"() {
    let s = race(3);
    const collide = (topId: string, otherId: string) => {
      const at = openSpot();
      s = setPlayers(s, { [topId]: { pos: at, speed: 4, lane: 1 }, [otherId]: { pos: at + 2, speed: 2, lane: 1 }, ...Object.fromEntries(ids.slice(0, 3).filter((id) => id !== topId && id !== otherId).map((id) => [id, { pos: 3, speed: 1, lane: 0 }])) });
      for (const id of ids.slice(0, 3)) s = pick(s, id, "hold", s.round, { now: s.roundEndsAt! - ROUND_MS + 500 });
      s = settle(s, fixed(0));
      return s.result!.moves.find((m) => m.id === otherId)!.rammed === true;
    };
    const next = () => {
      s = tick(s, s.showUntil!, fixed(0.9));
      while (s.phase !== "pick") s = tick(s, (s.showUntil ?? s.elf?.endsAt ?? s.roundEndsAt ?? 0) + 1, fixed(0.9));
    };
    assert.equal(collide("a", "b"), true);
    for (let i = 1; i < BUMP_VICTIM_COOLDOWN_ROUNDS; i += 1) {
      next();
      assert.equal(collide("c", "b"), false, `b was just shoved (round ${s.round})`);
    }
    next();
    assert.equal(collide("c", "b"), true, "after the victim cooldown a different sleigh can shove b");
  },

  "bumping: over 80 rounds of forced collisions, a pair bumps only now and then"() {
    let s = race(2);
    let rams = 0;
    let rounds = 0;
    const random = (() => {
      let a = 7;
      return () => {
        a = (a * 1664525 + 1013904223) % 4294967296;
        return a / 4294967296;
      };
    })();
    while (rounds < 80 && s.phase !== "won") {
      while (s.phase !== "pick" && s.phase !== "won") s = tick(s, (s.showUntil ?? s.elf?.endsAt ?? s.roundEndsAt ?? 0) + 1, random);
      if (s.phase !== "pick") break;
      const at = openSpot();
      s = setPlayers(s, { a: { pos: at, speed: 4, lane: 1 }, b: { pos: at + 2, speed: 2, lane: 1 } });
      s = pick(s, "a", "hold", s.round, { now: s.roundEndsAt! - ROUND_MS + 500 });
      s = pick(s, "b", "hold", s.round, { now: s.roundEndsAt! - ROUND_MS + 600 });
      s = settle(s, random);
      if (s.result?.moves.some((m) => m.rammed)) rams += 1;
      rounds += 1;
    }
    assert.ok(rounds >= 60);
    assert.ok(rams >= 10 && rams <= Math.ceil(rounds / BUMP_COOLDOWN_ROUNDS), `${rams} bumps in ${rounds} rounds`);
  },

  "big moment: every round names someone; quiet rounds go to the biggest mover"() {
    let s = race(2);
    // Far from any hazard or present, nobody throws: the biggest mover gets the card.
    const open = Array.from({ length: 200 }, (_, i) => i + 5).find((at) => !HAZARDS.some((h) => h.at > at - 3 && h.at < at + 30) && !FORKS.some((f) => f > at && f <= at + 30))!;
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
    s = setPlayers(s, { a: { item: "snowball", pos: 30, lane: 0 }, b: { pos: 31, lane: 2 } });
    s = throwSnowball(s, "a", "b", 1, { now: T0 + 1000 });
    s = pick(s, "a", "hold", 1, { now: T0 + 1100 });
    s = pick(s, "b", "hold", 1, { now: T0 + 1200 });
    s = settle(s);
    assert.equal(s.result?.kind, "hit");
    assert.equal(s.result?.title, "RACER 2 GOT SNOWBALLED!");
    assert.equal(s.result?.line, "Racer 2 loses 2 speed.");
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

  "lanes: a hazard only spins out sleighs in its lane, at speed 5"() {
    let s = race(3);
    s = setPlayers(s, {
      a: { pos: firstHazard - 2, speed: 4, lane: hazardLane },
      b: { pos: firstHazard - 2, speed: 4, lane: safeLane },
      c: { pos: firstHazard - 2, speed: 3, lane: hazardLane },
    });
    s = pick(s, "a", "up", 1, { now: T0 + 1000 });
    s = pick(s, "b", "up", 1, { now: T0 + 1000 });
    s = pick(s, "c", "up", 1, { now: T0 + 1500 });
    s = settle(s, fixed(0.9));
    assert.equal(player(s, "a").pos, firstHazard);
    assert.equal(player(s, "a").speed, 1);
    // Same speed, other lane: drives right past.
    assert.equal(player(s, "b").pos, firstHazard + 3);
    assert.equal(player(s, "b").speed, 5);
    // Speed 4 usually drives straight over it, even in its lane (a high roll misses the chance).
    assert.equal(player(s, "c").pos, firstHazard + 2);
    assert.equal(s.result?.kind, "spin");
    assert.equal(s.result?.title, "SPIN OUT!");
    assert.ok(JOKES.some((j) => s.result!.line.includes(j.a)));
    assert.deepEqual(s.result?.moves.find((m) => m.id === "a"), { id: "a", from: firstHazard - 2, to: firstHazard, spun: true });
  },


  "lanes: a hazard at speed 4 can spin you out when luck is bad"() {
    const start = () => {
      let s = race(1);
      s = setPlayers(s, { a: { pos: firstHazard - 2, speed: 3, lane: hazardLane } });
      return pick(s, "a", "up", 1, { now: T0 + 1000 });
    };
    const lucky = settle(start(), fixed(0.9));
    assert.equal(player(lucky, "a").pos, firstHazard + 2);
    assert.equal(player(lucky, "a").speed, 4);
    assert.notEqual(lucky.result?.kind, "spin");
    const unlucky = settle(start(), fixed(0));
    assert.equal(player(unlucky, "a").pos, firstHazard);
    assert.equal(player(unlucky, "a").speed, 1);
    assert.equal(unlucky.result?.kind, "spin");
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

  "elf vote: a self-vote is rejected (400) and a stray one never counts"() {
    let s = race(3, { elfCount: 0, elfCountdown: 1 });
    s = setPlayers(s, { a: { pos: 20 }, b: { pos: 20 }, c: { pos: 20 } });
    s = tick(s, s.roundEndsAt!, fixed(0.9));
    s = tick(s, s.showUntil!, fixed(0.9));
    assert.equal(s.phase, "elf");
    const at = s.elf!.at;
    let status = 0;
    try {
      voteElf(s, "a", "a", { now: at + 100 });
    } catch (error) {
      status = (error as BoardError).status;
    }
    assert.equal(status, 400);
    assert.deepEqual(s.elf!.votes, {});
    // Even a vote that got into the record some other way is ignored when the votes are counted.
    const sneaky = { ...s, elf: { ...s.elf!, votes: { a: "a", b: "a" } } };
    const t = tallyElf(sneaky, fixed(0.5));
    assert.match(t.elf!.text, /\(1 vote\)$/);
  },

  "bumping: a faster sleigh that passes a slower one in the same lane bumps it, even on a different space"() {
    const at = openSpot();
    let s = race(2);
    s = setPlayers(s, { a: { pos: at, speed: 4, lane: 1 }, b: { pos: at + 2, speed: 1, lane: 1 } });
    s = pick(s, "a", "hold", 1, { now: T0 + 500 });
    s = pick(s, "b", "hold", 1, { now: T0 + 600 });
    s = settle(s, fixed(0));
    // a drove to at + 4, b to at + 3: a passed b, and b gets shoved back 1.
    assert.equal(player(s, "a").pos, at + 4);
    assert.equal(player(s, "b").pos, at + 2);
    assert.equal(s.result?.kind, "ram");
    assert.equal(s.result?.line, "Racer 2 gets shoved back 1 space.");
    // Different lane, nothing in a group of 4: no bump.
    let g = race(4);
    g = setPlayers(g, { a: { pos: at, speed: 4, lane: 0 }, b: { pos: at + 2, speed: 1, lane: 2 }, c: { pos: 2, speed: 1, lane: 1 }, d: { pos: 3, speed: 1, lane: 1 } });
    for (const id of ["a", "b", "c", "d"]) g = pick(g, id, "hold", 1, { now: T0 + 500 });
    g = settle(g, fixed(0));
    assert.ok(!g.result?.moves.some((m) => m.rammed));
    // A passer that is slower never bumps (it only got near).
    let slow = race(2);
    slow = setPlayers(slow, { a: { pos: at, speed: 1, lane: 1 }, b: { pos: at + 2, speed: 3, lane: 1 } });
    for (const id of ["a", "b"]) slow = pick(slow, id, "hold", 1, { now: T0 + 500 });
    slow = settle(slow, fixed(0));
    assert.ok(!slow.result?.moves.some((m) => m.rammed));
  },

  "bumping: nose to tail in a small group: after the opening rounds, a sleigh at the same speed right behind another taps it"() {
    const at = openSpot();
    let s = race(2, { round: 5 });
    s = setPlayers(s, { a: { pos: at, speed: 3, lane: 1 }, b: { pos: at + 4, speed: 3, lane: 1 } });
    for (const id of ["a", "b"]) s = pick(s, id, "hold", s.round, { now: s.roundEndsAt! - ROUND_MS + 500 });
    s = settle(s, fixed(0));
    // a ends at + 3, b at + 7: 4 spaces apart, same lane, same speed: the one in front (b) is shoved back 1.
    assert.equal(s.result?.moves.find((m) => m.id === "b")?.rammed, true);
    assert.equal(player(s, "b").pos, at + 6);
    // The very first rounds are quiet: everyone is bunched at the start line.
    let e = race(2, { round: 1 });
    e = setPlayers(e, { a: { pos: at, speed: 3, lane: 1 }, b: { pos: at + 4, speed: 3, lane: 1 } });
    for (const id of ["a", "b"]) e = pick(e, id, "hold", e.round, { now: e.roundEndsAt! - ROUND_MS + 500 });
    e = settle(e, fixed(0));
    assert.ok(!e.result?.moves.some((m) => m.rammed));
    // A group of 6 or more only bumps on a real pass or the same space.
    let g = race(6, { round: 5 });
    g = setPlayers(g, { a: { pos: at, speed: 3, lane: 1 }, b: { pos: at + 4, speed: 3, lane: 1 } });
    for (const p of g.players) g = pick(g, p.id, "hold", g.round, { now: g.roundEndsAt! - ROUND_MS + 500 });
    g = settle(g, fixed(0));
    assert.ok(!g.result?.moves.find((m) => m.id === "b")?.rammed);
  },

  "bumping: the gap between bump rounds grows with the group, so 12 players stay a special moment"() {
    assert.ok(bumpGap(2) >= 3 && bumpGap(2) <= bumpGap(6) && bumpGap(6) <= bumpGap(12));
    assert.ok(bumpGap(12) >= 6);
    for (const n of [12]) {
      const rounds = Array.from({ length: 60 }, (_, i) => playGame(n, 900 + i));
      const share = rounds.reduce((t, r) => t + r.bumpRounds, 0) / rounds.reduce((t, r) => t + r.rounds, 0);
      assert.ok(share <= 0.16, `${n} players: bump rounds were ${(share * 100).toFixed(1)}% of rounds`);
    }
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
    // Nobody votes for their own sleigh: the server says no, and a ballot is never shown without yourself.
    for (const id of ["a", "b", "c", "d"]) assert.throws(() => voteElf(s, id, id, { now: at + 500 }), /own sleigh/);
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

  "stuck streak: a sleigh already held back STUCK_LIMIT rounds in a row can't be frozen or swapped away again"() {
    const at = openSpot();
    let f = race(3);
    f = setPlayers(f, { a: { pos: at, speed: 1, lane: 0, item: "freeze" }, b: { pos: at + 5, speed: 2, lane: 1 }, c: { pos: at + 9, speed: 3, lane: 2 } });
    f = { ...f, stuck: { c: STUCK_LIMIT } };
    f = armItem(f, "a", true, 1, { now: T0 + 100 });
    for (const id of ["a", "b", "c"]) f = pick(f, id, "hold", 1, { now: T0 + 500 });
    f = settle(f);
    assert.ok(player(f, "c").pos > at + 9, "the leader drove on");
    assert.equal(f.stuck?.c, 0);

    let w = race(3);
    w = setPlayers(w, { a: { pos: at, speed: 1, lane: 0, item: "swap" }, b: { pos: at + 5, speed: 1, lane: 1 }, c: { pos: at + 9, speed: 1, lane: 2 } });
    w = { ...w, stuck: { b: STUCK_LIMIT } };
    w = armItem(w, "a", true, 1, { now: T0 + 100 });
    for (const id of ["a", "b", "c"]) w = pick(w, id, "hold", 1, { now: T0 + 500 });
    w = settle(w);
    assert.equal(player(w, "b").pos, at + 6, "b was not swapped back");
    assert.equal(player(w, "a").pos, at + 10, "a traded with c instead");
  },

  "stuck streak: no sleigh makes zero progress more than 2 rounds in a row, at any group size"() {
    for (const n of [2, 4, 6, 12]) {
      for (let i = 0; i < 120; i += 1) {
        const g = playGame(n, 7000 + i);
        assert.ok(g.stuckMax <= STUCK_LIMIT, `${n} players, game ${i}: stuck ${g.stuckMax} rounds in a row`);
      }
    }
  },


  "reveal cards: a yeti volley and a RAMMED in the same round both get a card, yeti first, each for 2 seconds"() {
    const at = openSpot();
    let s = race(2, { nextEventRound: 99 });
    s = applyTest(s, "yeti", { now: T0 + 100, allowed: true });
    // After the yeti lands both lose 2 speed: 5 -> 3 and 3 -> 1. Hold from at and at+2, same lane, ends on the same space.
    s = setPlayers(s, { a: { pos: at, speed: 5, lane: 1 }, b: { pos: at + 2, speed: 3, lane: 1 } });
    s = pick(s, "a", "hold", s.round, { now: s.roundEndsAt! - 500 });
    s = pick(s, "b", "hold", s.round, { now: s.roundEndsAt! - 400 });
    s = settle(s);
    assert.deepEqual(cardKinds(s), ["yeti", "ram"]);
    assert.match(s.result!.title, /YETI/);
    assert.match(s.result!.line, /loses? 2 speed/);
    assert.match(s.result!.more![0].title, /RAMMED/);
    assert.match(s.result!.more![0].line, /shoved back 1 space/);
    assert.equal(s.showUntil, s.result!.at + showMsFor(s.result!));
    assert.equal(showMsFor(s.result!), MOVE_MS + REVEAL_MS * 2);
    assert.ok(s.result!.moves.some((m) => m.rammed));
    assert.equal(player(s, "a").speed, 3);
    assert.equal(player(s, "b").speed, 1);
  },

  "reveal cards: a snowball hit and a RAMMED in the same round both get a card; no speed loss is left off"() {
    const at = openSpot();
    let s = race(2);
    s = setPlayers(s, { a: { pos: at, speed: 5, lane: 1, item: "snowball" }, b: { pos: at + 2, speed: 3, lane: 1 } });
    s = throwSnowball(s, "a", "b", 1, { now: T0 + 100 });
    s = pick(s, "a", "hold", 1, { now: T0 + 200 });
    s = pick(s, "b", "hold", 1, { now: T0 + 300 });
    s = settle(s);
    const kinds = cardKinds(s);
    assert.ok(kinds.includes("hit"), kinds.join(","));
    assert.ok(kinds.includes("ram"), kinds.join(","));
    const hit = allCards(s).find((c) => c.kind === "hit")!;
    assert.match(hit.line, /loses? 2 speed/);
    const ram = allCards(s).find((c) => c.kind === "ram")!;
    assert.match(ram.line, /shoved back 1 space/);
    assert.equal(player(s, "b").speed, 1);
  },

  "reveal cards: a spin-out and a yeti volley in the same round both get a card"() {
    let s = race(2, { nextEventRound: 99 });
    s = applyTest(s, "yeti", { now: T0 + 100, allowed: true });
    s = setPlayers(s, { a: { pos: firstHazard - 2, speed: 5, lane: hazardLane }, b: { pos: firstHazard - 2, speed: 3, lane: safeLane } });
    // A ducked sleigh keeps its speed, so a can still spin on the hazard; b is hit and loses 2 speed.
    const ball = s.throws.find((t) => t.to.id === "a");
    if (ball) s = duck(s, "a", { now: ball.at + 400 });
    s = pick(s, "a", "hold", s.round, { now: s.roundEndsAt! - 500 });
    s = pick(s, "b", "hold", s.round, { now: s.roundEndsAt! - 400 });
    s = settle(s);
    const kinds = cardKinds(s);
    assert.ok(kinds.includes("spin"), kinds.join(","));
    assert.ok(kinds.includes("yeti"), kinds.join(","));
    assert.equal(kinds[0], "spin");
    assert.equal(player(s, "a").speed, 1);
    assert.ok(allCards(s).some((c) => /loses? 2 speed/.test(c.line)));
    assert.equal(showMsFor(s.result!), MOVE_MS + REVEAL_MS * kinds.length);
  },

  "reveal cards: a stampede and a RAMMED in the same round both get a card"() {
    const at = openSpot();
    let s = race(2, { nextEventRound: 99 });
    s = applyTest(s, "stampede", { now: T0 + 100, allowed: true });
    const lane = s.event!.lane ?? 1;
    s = setPlayers(s, { a: { pos: at, speed: 5, lane }, b: { pos: at + 2, speed: 3, lane } });
    s = pick(s, "a", "hold", s.round, { now: s.roundEndsAt! - 500 });
    s = pick(s, "b", "hold", s.round, { now: s.roundEndsAt! - 400 });
    s = settle(s);
    const cards = allCards(s);
    assert.ok(cards.some((c) => c.title === "STAMPEDE!" && /loses? 2 speed/.test(c.line)), JSON.stringify(cards));
    assert.ok(cards.some((c) => c.kind === "ram" && /shoved back 1 space/.test(c.line)), JSON.stringify(cards));
    assert.equal(player(s, "a").speed, 3);
    assert.equal(player(s, "b").speed, 1);
  },

  "reveal cards: FREEZE and SWAP still get a card when a ram also lands"() {
    const at = openSpot();
    // Freeze the leader (d, other lane) while a rams b in lane 1.
    let s = race(4);
    s = setPlayers(s, { a: { pos: at, speed: 5, lane: 1, item: "freeze" }, b: { pos: at + 2, speed: 3, lane: 1 }, c: { pos: at, speed: 1, lane: 0 }, d: { pos: at + 20, speed: 3, lane: 2 } });
    s = armItem(s, "a", true, 1, { now: T0 + 100 });
    for (const id of ["a", "b", "c", "d"]) s = pick(s, id, "hold", 1, { now: T0 + 500 });
    s = settle(s);
    let kinds = cardKinds(s);
    assert.ok(kinds.includes("freeze"), kinds.join(","));
    assert.ok(kinds.includes("ram"), kinds.join(","));

    // SWAP a with c (lane 0); b rams d in lane 1. Swapped sleighs are not the rammed pair.
    let w = race(4);
    w = setPlayers(w, { a: { pos: at, speed: 1, lane: 0, item: "swap" }, c: { pos: at + 2, speed: 1, lane: 0 }, b: { pos: at + 16, speed: 5, lane: 1 }, d: { pos: at + 18, speed: 3, lane: 1 } });
    w = armItem(w, "a", true, 1, { now: T0 + 100 });
    for (const id of ["a", "b", "c", "d"]) w = pick(w, id, "hold", 1, { now: T0 + 500 });
    w = settle(w);
    kinds = cardKinds(w);
    assert.ok(kinds.includes("swap"), kinds.join(","));
    assert.ok(kinds.includes("ram"), kinds.join(","));
  },


  "locked-in count: two racers on the board stay 0 of 2 even if one is idle"() {
    let s = race(2, { missed: { b: IDLE_AFTER_ROUNDS } });
    const view = boardView(s, null, T0 + 100);
    assert.equal(view.players.length, 2);
    assert.equal(view.players.filter((p) => p.idle).length, 1);
    assert.deepEqual(lockedInTally(view.players), { picked: 0, total: 2 });
    // The round still does not wait for the idle sleigh.
    s = pick(s, "a", "hold", 1, { now: T0 + 200 });
    assert.equal(allPicked(s), true);
    assert.deepEqual(lockedInTally(boardView(s, null, T0 + 200).players), { picked: 1, total: 2 });
  },

  "player phones: a 3-player race shows Place X of 3 and N of 3 locked in, not of 1"() {
    const s = race(3);
    const views = ["a", "b", "c"].map((id) => boardView(s, id, T0 + 100));
    for (const view of views) {
      assert.equal(view.players.length, 3, "the player view must include the whole roster");
      const tally = playerFieldTally(view);
      assert.equal(tally.field, 3);
      assert.equal(tally.locked, 0);
      assert.ok(tally.place >= 1 && tally.place <= 3);
    }
    const picked = pick(s, "a", "hold", 1, { now: T0 + 200 });
    const forA = playerFieldTally(boardView(picked, "a", T0 + 200));
    const forB = playerFieldTally(boardView(picked, "b", T0 + 200));
    assert.deepEqual(forA, { place: forA.place, field: 3, locked: 1 });
    assert.deepEqual(forB, { place: forB.place, field: 3, locked: 1 });
    assert.equal(playerFieldTally(boardView(s, "b", T0 + 200), true).locked, 1, "my pending click counts before the poll");
  },

  "player phones: a 12-player race shows Place X of 12 and N of 12 locked in"() {
    let s = freshBoard();
    for (let i = 0; i < 12; i += 1) s = joinBoard(s, { playerId: `racer-${i + 1}`, name: `Racer ${i + 1}`, tree: null }, i);
    s = applyHost(s, { action: "start" }, { now: T0 });
    s = { ...s, elfCount: ELF_MAX_PER_GAME, nextEventRound: 10_000 };
    const ids = s.players.map((p) => p.id);
    for (const id of ids) {
      const view = boardView(s, id, T0 + 100);
      assert.equal(view.players.length, 12);
      assert.deepEqual(playerFieldTally(view), { place: view.you!.rank, field: 12, locked: 0 });
    }
    let next = s;
    for (const id of ids.slice(0, 5)) next = pick(next, id, "hold", 1, { now: T0 + 200 });
    const view = boardView(next, ids[11], T0 + 200);
    assert.equal(playerFieldTally(view).field, 12);
    assert.equal(playerFieldTally(view).locked, 5);
    assert.equal(lockedInTally(view.players).total, 12);
  },

  "test mode: SHORTCUT win is not buried by a stampede already on the board"() {
    let s = race(2);
    s = applyTest(s, "stampede", { now: T0 + 100, allowed: true });
    assert.equal(s.event?.kind, "stampede");
    s = applyTest(s, "shortcut-win", { now: T0 + 200, allowed: true, targetId: "a" });
    assert.equal(s.event, null);
    assert.equal(s.testShortcut, "win");
    const out = tick(s, s.roundEndsAt!, fixed(0));
    const cards = resultCards(out.result!);
    assert.ok(cards.some((c) => /SHORTCUT|SAFE ROAD|FORK/i.test(c.title) || /shortcut/i.test(c.line)), JSON.stringify(cards));
    assert.ok(!cards.some((c) => c.title === "STAMPEDE!"), JSON.stringify(cards));
  },

  "test mode: FORK, BOOST and instant finish on demand; production ignores them"() {
    for (const what of ["fork", "boost", "finish"] as const) {
      const s = race(2);
      assert.equal(applyTest(s, what, { now: T0 + 100, allowed: testModeAllowed({ VERCEL_ENV: "production" }), targetId: "a" }), s, `${what} is ignored in production`);
    }
    const fork = FORKS[0];
    let s = applyTest(race(2), "fork", { now: T0 + 100, allowed: true, targetId: "a" });
    assert.equal(player(s, "a").pos, fork - 1);
    assert.equal(s.routes.a, undefined);
    assert.ok(forkAhead(player(s, "a")) != null);
    assert.equal(s.phase, "pick");
    assert.ok((s.roundEndsAt ?? 0) >= T0 + 100 + 12_000);
    assert.equal(boardView(s, "a", T0 + 200).you?.fork, true);
    assert.equal(s.notice?.title, "FORK!");

    s = applyTest(race(2), "boost", { now: T0 + 100, allowed: true, targetId: "a" });
    assert.equal(player(s, "a").item, "boost");
    assert.ok(s.using.includes("a"));
    const boosted = tick(s, s.roundEndsAt!, fixed(0.9));
    assert.equal(boosted.result?.kind, "boost");
    assert.equal(boosted.result?.title, "BOOST!");
    const move = boosted.result!.moves.find((m) => m.id === "a")!;
    assert.equal(move.boosted, true);
    assert.equal(move.to, move.from + player(s, "a").speed + BOOST_SQUARES);

    const finished = applyTest(race(2), "finish", { now: T0 + 100, allowed: true, targetId: "a" });
    assert.equal(finished.phase, "won");
    assert.equal(finished.winnerId, "a");
    const win = resultCards(finished.result!).find((c) => c.kind === "win");
    assert.ok(win, JSON.stringify(finished.result));
    assert.ok(/Merry Christmas/i.test(win!.line), win!.line);
    assert.equal(boardView(finished, "b", T0 + 200).phase, "won");
  },


  "test mode: mid-race, each button forces only its own card (no elf, no leftover yeti)"() {
    for (const what of ["fork", "shortcut-win"] as const) {
      const s = race(2);
      assert.equal(applyTest(s, what, { now: T0 + 100, allowed: testModeAllowed({ VERCEL_ENV: "production" }), targetId: "a" }), s, `${what} is ignored in production mid-race too`);
    }

    // A yeti volley is in the air: Shortcut: win must clear it and show SHORTCUT!, not THE YETI.
    let s = race(2);
    s = applyTest(s, "yeti", { now: T0 + 100, allowed: true });
    assert.equal(s.event?.kind, "yeti");
    s = applyTest(s, "shortcut-win", { now: T0 + 200, allowed: true, targetId: "a" });
    assert.equal(s.event, null);
    assert.equal(s.throws.filter((t) => !t.settled).length, 0);
    const afterShortcut = tick(s, s.roundEndsAt!, fixed(0));
    const shortcutCards = resultCards(afterShortcut.result!);
    assert.ok(shortcutCards.some((c) => /shortcut/i.test(`${c.title} ${c.line}`)), JSON.stringify(shortcutCards));
    assert.ok(!shortcutCards.some((c) => /YETI/i.test(c.title)), JSON.stringify(shortcutCards));
    const next = tick(afterShortcut, (afterShortcut.showUntil ?? afterShortcut.roundEndsAt)! + 1, fixed(0));
    assert.notEqual(next.phase, "elf");
    assert.notEqual(next.event?.round, next.round);
    assert.equal(next.throws.filter(isYeti).length, 0);

    // The reveal has just started and an elf visit is due: Fork must not become an elf vote.
    let r = race(2, { elfCount: 0, elfCountdown: 1, nextEventRound: 10_000 });
    r = pick(r, "a", "hold", 1, { now: T0 + 100 });
    r = pick(r, "b", "hold", 1, { now: T0 + 100 });
    r = settle(r);
    assert.equal(r.phase, "show");
    const wouldElf = tick(r, r.showUntil! + 1, fixed(0.9));
    assert.equal(wouldElf.phase, "elf", "setup: an elf visit was due after this reveal");
    r = applyTest(r, "fork", { now: (r.showUntil ?? T0) - 10, allowed: true, targetId: "a" });
    assert.equal(r.phase, "pick");
    assert.equal(r.elf, null);
    assert.ok(forkAhead(player(r, "a")) != null);
    const afterFork = tick(r, r.roundEndsAt!, fixed(0.9));
    const afterShow = tick(afterFork, (afterFork.showUntil ?? afterFork.roundEndsAt)! + 1, fixed(0.9));
    assert.notEqual(afterShow.phase, "elf", "Fork silenced the pending elf visit");
  },

  "test mode: a forced SHORTCUT cannot be switched to SAFE ROAD"() {
    let s = race(2);
    s = applyTest(s, "shortcut-win", { now: T0 + 100, allowed: true, targetId: "a" });
    assert.equal(s.routes.a, "short");
    assert.equal(boardView(s, "a", T0 + 200).you?.routeLocked, true);
    assert.throws(() => chooseRoute(s, "a", "safe", s.round, { now: T0 + 200 }), /locked/i);
    assert.equal(chooseRoute(s, "a", "short", s.round, { now: T0 + 200 }).routes.a, "short");
  },

  "spin out: the card names the real hazard; different hazards get their own queued cards"() {
    // Same hazard (the first is a snowdrift): one card names both.
    const drift = HAZARDS.find((h) => h.kind === "drift")!;
    const driftLane = drift.lanes[0];
    let same = race(2);
    same = setPlayers(same, {
      a: { pos: drift.at - 2, speed: 4, lane: driftLane },
      b: { pos: drift.at - 2, speed: 4, lane: driftLane },
    });
    same = pick(same, "a", "up", 1, { now: T0 + 100 });
    same = pick(same, "b", "up", 1, { now: T0 + 100 });
    same = settle(same, fixed(0.9));
    const sameCards = allCards(same).filter((c) => c.kind === "spin" && c.title === "SPIN OUT!");
    assert.equal(sameCards.length, 1, JSON.stringify(sameCards));
    assert.match(sameCards[0].line, /^Racer 1 and Racer 2 hit a snowdrift and spun out\./);
    assert.ok(!/trouble/i.test(sameCards[0].line), sameCards[0].line);

    // Different hazards in one round: a card for ice, a card for the snowdrift, queued.
    const ice = HAZARDS.find((h) => h.kind === "ice")!;
    const iceLane = ice.lanes[0];
    let mix = race(2);
    mix = setPlayers(mix, {
      a: { pos: drift.at - 2, speed: 4, lane: driftLane },
      b: { pos: ice.at - 2, speed: 4, lane: iceLane },
    });
    mix = pick(mix, "a", "up", 1, { now: T0 + 100 });
    mix = pick(mix, "b", "up", 1, { now: T0 + 100 });
    mix = settle(mix, fixed(0.9));
    const mixCards = allCards(mix).filter((c) => c.kind === "spin" && c.title === "SPIN OUT!");
    assert.equal(mixCards.length, 2, JSON.stringify(mixCards));
    assert.match(mixCards[0].line, /^Racer 1 hit a snowdrift and spun out\./);
    assert.match(mixCards[1].line, /^Racer 2 hit ice and spun out\./);
    assert.equal(showMsFor(mix.result!), 1000 + 2 * 2000); // MOVE_MS + two reveal cards
    assert.ok(!mixCards.some((c) => /trouble/i.test(c.line)), JSON.stringify(mixCards));
  },

  "12 players race about 30 minutes (human-speed picks): median 25 to 28, p90 under 30, the clock rarely decides"() {
    const games = Array.from({ length: 300 }, (_, i) => playGame(12, i + 1));
    const mins = games.map((g) => g.minutes).sort((a, b) => a - b);
    const median = mins[150];
    const p90 = mins[270];
    assert.ok(median >= 25 && median <= 28.5, `median ${median}`);
    assert.ok(p90 <= 30, `p90 ${p90}`);
    const byClock = games.filter((g) => g.reason === "time").length;
    assert.ok(byClock <= 15, `${byClock} of 300 games were decided by the clock`);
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

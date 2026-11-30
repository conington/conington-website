import assert from "node:assert/strict";

import type { Redis } from "@upstash/redis";

import { isNewer } from "@/app/winter-games/board/client";
import { winterKey } from "@/lib/winter-games/keys";
import { applyHost, boardView, BoardError, ELF_MAX_PER_GAME, ELF_MS, freshBoard, isBoardState, joinBoard, loadBoard, needsTick, pick, ROUND_MS, SHOW_MS, tick, type BoardState } from "./logic";
import { PLAYER_SETTLE_LAG_MS, pollBoard, type BoardStore } from "./poll";
import { mutateWithScripts, persistIfAbsent, readFromRedis } from "./store";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const P3 = "33333333-3333-4333-8333-333333333333";
const T0 = 1_000_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A store that behaves like the Redis one: one lock, a few tries to get it, then
 * "The board is busy" (503). Reads are lock-free. No-op mutations don't write.
 */
function fakeStore(initial: BoardState, tries: number) {
  let saved = structuredClone(initial);
  let locked = false;
  let writes = 0;
  let busy = 0;
  const store: BoardStore = {
    read: async () => {
      await sleep(1);
      return structuredClone(saved);
    },
    mutate: async (fn) => {
      let mine = false;
      for (let i = 0; i < tries && !mine; i += 1) {
        if (!locked) {
          locked = true;
          mine = true;
        } else await sleep(2);
      }
      if (!mine) {
        busy += 1;
        throw new BoardError("The board is busy. Try again in a second.", 503);
      }
      try {
        const loaded = structuredClone(saved);
        await sleep(5); // the round trip to Redis
        const next = fn(loaded);
        if (next !== loaded) {
          saved = structuredClone(next);
          writes += 1;
        }
        return next;
      } finally {
        locked = false;
      }
    },
  };
  return { store, stats: () => ({ writes, busy }), saved: () => saved };
}

function threeRacers(patch: Partial<BoardState> = {}): BoardState {
  let state: BoardState = freshBoard();
  state = joinBoard(state, { playerId: P1, name: "Snow Fox", tree: "pine" }, 1);
  state = joinBoard(state, { playerId: P2, name: "Ice Owl", tree: "ice" }, 2);
  state = joinBoard(state, { playerId: P3, name: "Elf Nine", tree: "snowy" }, 3);
  state = applyHost(state, { action: "start" }, { now: T0 });
  return { ...state, ...patch };
}

/** Host page stays open across "Clear everyone": its poll marker must still accept the new joins. */
async function testHostPicksUpJoinsAfterClearWithoutReload() {
  const redis = fakeRedis(() => 1);
  const now = Date.now();
  let state = await mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(1), name: "Old Fox", tree: null }, now));
  state = await mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(2), name: "Old Bear", tree: null }, now));
  let view = boardView(state, null, now);
  assert.equal(view.players.length, 2);

  // A poll is already in flight when the host clicks Clear everyone.
  const staleBeforeClear = boardView(state, null, now);
  const cleared = await mutateWithScripts(redis, (s) => applyHost(s, { action: "clear" }, { now: now + 50 }));
  const clearView = boardView(cleared, null, now + 50);
  if (isNewer(view, clearView)) view = clearView;
  assert.equal(view.players.length, 0, "the open host must show 0 racers after clear");
  assert.ok(view.epoch > staleBeforeClear.epoch);

  // The late pre-clear poll must not restore the old roster.
  if (isNewer(view, staleBeforeClear)) view = staleBeforeClear;
  assert.equal(view.players.length, 0, "a late pre-clear poll must not undo Clear everyone");

  const names = ["Snow Fox", "Star Bright", "Frost Bear"];
  for (const [i, name] of names.entries()) {
    state = await mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(10 + i), name, tree: null }, now + 100 + i));
    const next = boardView(state, null, now + 100 + i);
    if (isNewer(view, next)) view = next;
  }
  assert.equal(view.players.length, 3, `host should see 3 new racers without a reload, got ${view.players.map((p) => p.name).join(", ")}`);
  assert.deepEqual(view.players.map((p) => p.name).sort(), [...names].sort());
  assert.equal(view.epoch, state.epoch);

  // Start the race; the same open host must follow it.
  state = await mutateWithScripts(redis, (s) => applyHost(s, { action: "start" }, { now: now + 200 }));
  const started = boardView(state, null, now + 200);
  if (isNewer(view, started)) view = started;
  assert.equal(view.phase, "pick");
  assert.equal(view.players.length, 3);
  console.log("clear-then-rejoin: open host kept its poll marker, saw 3 new racers, and followed the start");
}

/**
 * Code Checker: never accept an older room; a newer epoch always wins, regardless of
 * player count; within a room the higher revision wins.
 */
function testCodeCheckerIsNewerCases() {
  const old5 = { epoch: 100, revision: 20, players: [1, 2, 3, 4, 5] };
  const cleared = { epoch: 200, revision: 21, players: [] as number[] };
  const joined1 = { epoch: 200, revision: 22, players: [1] };
  // (1) A tab is on an old 5-player room, then Clear, then someone joins before the next poll.
  assert.equal(isNewer(old5, joined1), true, "a newer 1-player room after Clear must be accepted (real shrink)");
  assert.equal(isNewer(old5, cleared), true);
  assert.equal(isNewer(cleared, joined1), true);

  // (2) A tab on the new 2-player room gets a late old 5-player response.
  const new2 = { epoch: 200, revision: 23, players: [1, 2] };
  assert.equal(isNewer(new2, old5), false, "a stale pre-Clear 5-player roster must not come back");
  assert.equal(isNewer(new2, { epoch: 200, revision: 24 }), true, "the real room still advances");
  assert.equal(isNewer(new2, { epoch: 200, revision: 23 }), false, "an equal revision is rejected");
  console.log("isNewer: real shrink after Clear is accepted; a late pre-Clear roster is rejected");
}

/** Invented snapshots are persisted once with SET NX, so a later clock epoch can never poison the marker. */
async function testInventedReadsShareOneEpochAndNeverOverwrite() {
  let n = 0;
  const redis = fakeRedis(() => 2 + (n++ % 3));
  const reads = await Promise.all(Array.from({ length: 8 }, () => readFromRedis(redis)));
  const epochs = new Set(reads.map((s) => s.epoch));
  assert.equal(epochs.size, 1, `concurrent first reads must share one room, got ${[...epochs].join(",")}`);
  assert.ok(reads.every((s) => s.players.length === 0));
  const first = reads[0].epoch;

  // A later invented board (clock moved forward) must not become the saved room.
  const later = loadBoard(null, Date.now() + 50_000);
  assert.ok(later.epoch > first, "the later invent really has a newer clock epoch");
  const discarded = await persistIfAbsent(redis, later);
  assert.equal(discarded.epoch, first, "SET NX keeps the first room; the later invent is thrown away");
  const again = await readFromRedis(redis);
  assert.equal(again.epoch, first);

  await mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(1), name: "Snow Fox", tree: null }, Date.now()));
  const afterJoin = await readFromRedis(redis);
  assert.equal(afterJoin.players.length, 1);
  assert.equal(afterJoin.epoch, first);
  const still = await persistIfAbsent(redis, loadBoard(null, Date.now() + 80_000));
  assert.equal(still.epoch, first);
  assert.equal(still.players.length, 1, "a late invent must not wipe a join");
  console.log("invented reads: 8 concurrent first reads shared one epoch; a later invent could not overwrite it");
}

/** Unreadable or old-format data is replaced; a valid board written in between is kept; no 503. */
async function testUnreadableBoardIsReplacedAndAConcurrentValidBoardIsKept() {
  const data = winterKey("winter-board");
  const token = `${data}:token`;

  const badJson = fakeRedis(() => 1, { [data]: "{not-json", [token]: "stale-token" });
  const healed = await readFromRedis(badJson);
  assert.equal(healed.v, 3);
  assert.equal(isBoardState(healed), true);
  assert.equal(healed.players.length, 0);
  assert.notEqual(badJson.kv.get(token), "stale-token", "a stale token is replaced with the new room");
  const again = await readFromRedis(badJson);
  assert.equal(again.epoch, healed.epoch);
  assert.equal(again.v, 3);

  const oldV2 = JSON.stringify({
    v: 2,
    revision: 44,
    phase: "lobby",
    players: [{ id: "old", name: "Old Fox" }],
    picks: {},
    using: [],
    coal: [],
    throws: [],
    clockMinutes: 30,
  });
  const v2 = fakeRedis(() => 1, { [data]: oldV2, [token]: "old-token" });
  const fromV2 = await readFromRedis(v2);
  assert.equal(fromV2.v, 3);
  assert.equal(isBoardState(fromV2), true);
  assert.equal(fromV2.players.length, 0, "an old v:2 board is replaced with a fresh room");
  assert.notEqual(v2.kv.get(data), oldV2);

  let calls = 0;
  const raced = fakeRedis(() => {
    calls += 1;
    return calls === 2 ? 40 : 1;
  }, { [data]: "{not-json", [token]: "stale" });
  const heal = readFromRedis(raced);
  const valid = joinBoard(freshBoard(), { playerId: playerId(1), name: "Snow Fox", tree: null }, Date.now());
  assert.equal(isBoardState(valid), true);
  await sleep(10);
  raced.kv.set(data, JSON.stringify(valid));
  raced.kv.set(token, "winner-token");
  const kept = await heal;
  assert.equal(kept.v, 3);
  assert.equal(kept.players.length, 1);
  assert.equal(kept.players[0].name, "Snow Fox");
  assert.equal(raced.kv.get(data), JSON.stringify(valid), "the concurrent valid board was not clobbered");
  console.log("self-heal: bad JSON and v:2 are replaced; a valid board written in between is kept; no 503");
}

async function testThirteenPollsAtTheDeadline() {
  // Snow Fox speeds up. Ice Owl and Elf Nine never pick, so they HOLD when the round runs out.
  let state = threeRacers({ elfCount: ELF_MAX_PER_GAME });
  state = pick(state, P1, "up", 1, { now: T0 + 1000 });
  const deadline = T0 + ROUND_MS;
  assert.ok(needsTick(state, deadline));

  for (const tries of [25, 2]) {
    // 25 tries is the real store. 2 tries makes most polls find the lock busy.
    const fake = fakeStore(state, tries);
    const results = await Promise.allSettled(Array.from({ length: 13 }, () => pollBoard(fake.store, deadline)));
    assert.deepEqual(
      results.filter((r) => r.status === "rejected").map((r) => String((r as PromiseRejectedResult).reason)),
      [],
      `tries ${tries}: no poll throws`,
    );
    // The round resolved exactly once.
    const saved = fake.saved();
    assert.equal(fake.stats().writes, 1, `tries ${tries}: one write`);
    assert.equal(saved.phase, "show");
    assert.equal(saved.result?.round, 1);
    assert.deepEqual(saved.players.map((p) => p.pos), [2, 1, 1], "everyone moved once, not 13 times");
    assert.equal(needsTick(saved, deadline), false);
    for (const r of results) {
      assert.equal(r.status, "fulfilled");
      if (r.status === "fulfilled") assert.ok(r.value.phase === "pick" || r.value.phase === "show");
    }
    if (tries === 2) assert.ok(fake.stats().busy > 0, "the busy path was exercised");
    console.log(`13 polls, ${tries} lock tries: ${fake.stats().writes} write, ${fake.stats().busy} found the lock busy, 0 errors`);
  }

  // Errors that are not BoardError still surface.
  const broken: BoardStore = {
    read: async () => state,
    mutate: async () => {
      throw new Error("boom");
    },
  };
  await assert.rejects(pollBoard(broken, deadline), /boom/);
  // Nothing due: no mutation at all.
  let mutations = 0;
  const idle: BoardStore = {
    read: async () => state,
    mutate: async (fn) => {
      mutations += 1;
      return fn(state);
    },
  };
  await pollBoard(idle, T0 + 1000);
  assert.equal(mutations, 0);
}

async function testElfEndsOnce() {
  let state = threeRacers({ elfCount: 0, elfCountdown: 1 });
  state = tick(state, T0 + ROUND_MS);
  state = tick(state, T0 + ROUND_MS + SHOW_MS);
  assert.equal(state.phase, "elf");
  assert.ok(state.elf);
  const end = state.elf.endsAt;
  assert.equal(end, T0 + ROUND_MS + SHOW_MS + ELF_MS);
  for (const tries of [25, 2]) {
    const fake = fakeStore(state, tries);
    const results = await Promise.allSettled(Array.from({ length: 13 }, () => pollBoard(fake.store, end)));
    assert.equal(results.filter((r) => r.status === "rejected").length, 0, `tries ${tries}: no poll throws`);
    const saved = fake.saved();
    assert.equal(fake.stats().writes, 1, `tries ${tries}: the elf settles once`);
    assert.equal(saved.elf, null);
    assert.equal(saved.phase, "pick");
    assert.equal(saved.round, state.round + 1, "one new round, not 13");
    assert.equal(needsTick(saved, end), false);
    console.log(`elf end, 13 polls, ${tries} lock tries: ${fake.stats().writes} write, ${fake.stats().busy} found the lock busy, 0 errors`);
  }
}

async function testPlayersLeaveTimersToTheBigScreen() {
  let state = threeRacers({ elfCount: ELF_MAX_PER_GAME });
  state = pick(state, P1, "up", 1, { now: T0 + 1000 });
  const deadline = T0 + ROUND_MS;
  const fake = fakeStore(state, 25);
  // Twelve players poll right at the deadline: nobody takes the write.
  await Promise.all(Array.from({ length: 12 }, () => pollBoard(fake.store, deadline, { settle: false })));
  assert.equal(fake.stats().writes, 0, "players' polls only read");
  // The big screen settles it.
  const after = await pollBoard(fake.store, deadline + 10, { settle: true });
  assert.equal(after.phase, "show");
  assert.equal(fake.stats().writes, 1);
  // No big screen open: a player's poll settles a deadline that is long gone, so nothing sticks.
  const lonely = fakeStore(state, 25);
  await pollBoard(lonely.store, deadline + 200, { settle: false });
  assert.equal(lonely.stats().writes, 0);
  const late = await pollBoard(lonely.store, deadline + PLAYER_SETTLE_LAG_MS, { settle: false });
  assert.equal(late.phase, "show");
  assert.equal(lonely.stats().writes, 1);
  console.log("players leave timers to the big screen: 12 player polls, 0 writes; big screen 1 write; no big screen: settled after the lag");
}

/** Mimic @upstash/redis parseResponse: JSON-parse strings in returned values, leave unparsable strings alone. */
function parseLikeUpstash(value: unknown): unknown {
  try {
    if (Array.isArray(value)) {
      return value.map((item) => {
        try {
          return parseLikeUpstash(item);
        } catch {
          return item;
        }
      });
    }
    if (typeof value !== "string") return value;
    const parsed = JSON.parse(value) as unknown;
    if (typeof parsed === "number" && String(parsed) !== value) return value;
    return parsed;
  } catch {
    return value;
  }
}

/** The bits of Upstash the board uses, with a round trip on every call (so reads and writes can interleave).
 * Pass upstash=true to auto-parse JSON strings in get/eval returns, the way @upstash/redis does by default. */
function fakeRedis(lag: () => number, seed: Record<string, string> = {}, upstash = false) {
  const kv = new Map<string, string>(Object.entries(seed));
  const maybeParse = (value: unknown) => (upstash ? parseLikeUpstash(value) : value);
  const redis = {
    kv,
    get: async (key: string) => {
      await sleep(lag());
      const value = kv.get(key);
      if (value == null) return null;
      return upstash ? parseLikeUpstash(value) : JSON.parse(value);
    },
    eval: async (script: string, keys: string[], args: string[]) => {
      await sleep(lag());
      let result: unknown;
      if (script.includes("wb-read")) result = [kv.get(keys[0]) ?? "", kv.get(keys[1]) ?? ""];
      else if (script.includes("wb-nx")) {
        const existing = kv.get(keys[0]);
        if (existing) result = [existing, kv.get(keys[1]) ?? ""];
        else {
          kv.set(keys[0], args[0]);
          kv.set(keys[1], args[1]);
          result = [args[0], args[1]];
        }
      } else if (script.includes("wb-replace-raw")) {
        const current = kv.get(keys[0]) ?? "";
        if (current !== args[0]) result = [0, current, kv.get(keys[1]) ?? ""];
        else {
          kv.set(keys[0], args[1]);
          kv.set(keys[1], args[2]);
          result = [1, args[1], args[2]];
        }
      } else {
        if ((kv.get(keys[1]) ?? "") !== args[0]) result = 0;
        else if (args[0] === "" && kv.get(keys[0])) result = 0;
        else {
          kv.set(keys[0], args[2]);
          kv.set(keys[1], args[1]);
          result = 1;
        }
      }
      return maybeParse(result);
    },
  };
  return redis as unknown as Redis & { kv: Map<string, string> };
}

async function testHostListKeepsGrowingWhileItsPageStaysOpen() {
  // The host page is open BEFORE anyone has joined (nothing saved yet). Players then join one by one,
  // some right in the middle of a host poll. Every name must reach the host with no reload.
  // (Used to fail: each poll invented its own epoch from the clock; one that landed between a join's read
  // and its write was newer than the epoch the join saved, so the host ignored every update after it.)
  let stuck = 0;
  let worstMs = 0;
  const trials = 40;
  for (let trial = 0; trial < trials; trial += 1) {
    let n = 0;
    const redis = fakeRedis(() => 2 + (n++ % 3));
    let view = boardView(await readFromRedis(redis), null);
    let polling = true;
    const host = (async () => {
      while (polling) {
        const next = boardView(await readFromRedis(redis), null);
        if (isNewer(view, next)) view = next;
        await sleep(3);
      }
    })();
    await sleep(trial * 1.3); // a different phase against the host's poll each time
    const names = ["Star Bright", "Frost Bear", "Holly Jay"];
    for (const [i, name] of names.entries()) {
      const t0 = Date.now();
      await mutateWithScripts(redis, (s) => joinBoard(s, { playerId: `00000000-0000-4000-8000-00000000000${i}`, name, tree: null }, Date.now()));
      while (!view.players.some((p) => p.name === name) && Date.now() - t0 < 2000) await sleep(5);
      worstMs = Math.max(worstMs, Date.now() - t0);
      if (!view.players.some((p) => p.name === name)) {
        stuck += 1;
        break;
      }
    }
    polling = false;
    await host;
  }
  assert.equal(stuck, 0, `${stuck} of ${trials} hosts never saw a name that joined`);
  assert.ok(worstMs < 2000, `slowest name took ${worstMs} ms`);
  console.log(`host list: ${trials} games, 3 players joining one by one with the page open: every name arrived (slowest ${worstMs} ms), 0 stuck`);
}


/** Host polls alone, nobody clicks: the round timer must still end the round and open the next one, five times. */
async function testIdleRoundsAdvanceOnHostPollsAlone() {
  const state = threeRacers({ elfCount: ELF_MAX_PER_GAME, nextEventRound: 10_000 });
  const fake = fakeStore(state, 8);
  let now = T0;
  const log: { round: number; phase: string; at: number }[] = [];
  for (let n = 1; n <= 5; n += 1) {
    let cur = await pollBoard(fake.store, now, { settle: true });
    assert.equal(cur.phase, "pick", `round ${n} should be open at t=${now}, got ${cur.phase} round ${cur.round}`);
    assert.equal(cur.round, n);
    assert.ok(cur.roundEndsAt != null, `round ${n} needs a deadline`);
    log.push({ round: cur.round, phase: cur.phase, at: now });
    now = cur.roundEndsAt! + 25;
    cur = await pollBoard(fake.store, now, { settle: true });
    assert.equal(cur.phase, "show", `round ${n} must resolve on the host poll after the timer, even with 0 picks (got ${cur.phase})`);
    log.push({ round: cur.round, phase: cur.phase, at: now });
    now = (cur.showUntil ?? now) + 25;
    cur = await pollBoard(fake.store, now, { settle: true });
    log.push({ round: cur.round, phase: cur.phase, at: now });
  }
  const last = await pollBoard(fake.store, now, { settle: true });
  assert.equal(last.round, 6, `after 5 resolved rounds the next should be 6, got ${last.round} ${last.phase}`);
  assert.equal(last.phase, "pick");
  console.log(`idle host polls: 5 rounds advanced with 0 clicks: ${log.map((e) => `${e.phase} r${e.round}@${e.at}`).join(" -> ")}`);
}


function playerId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** Two joins in the same millisecond, and a 12-join burst, must all land on one roster (no lost update). */
async function testConcurrentJoinsKeepTheWholeRoster() {
  const redis = fakeRedis(() => 1);
  const now = Date.now();
  const sameSecond = await Promise.all([
    mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(1), name: "Snow Fox", tree: null }, now)),
    mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(2), name: "Star Bright", tree: null }, now)),
  ]);
  const afterPair = await readFromRedis(redis);
  assert.equal(afterPair.players.length, 2, `same-second joins must both land, got ${afterPair.players.map((p) => p.name).join(",")}`);
  assert.deepEqual(afterPair.players.map((p) => p.name).sort(), ["Snow Fox", "Star Bright"]);
  assert.equal(afterPair.epoch, sameSecond[0].epoch);

  const burst = fakeRedis(() => 0);
  const results = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      mutateWithScripts(burst, (s) => joinBoard(s, { playerId: playerId(20 + i), name: `Racer ${i + 1}`, tree: null }, now)),
    ),
  );
  const afterBurst = await readFromRedis(burst);
  assert.equal(afterBurst.players.length, 12, `12-join burst kept ${afterBurst.players.length} racers: ${afterBurst.players.map((p) => p.name).join(", ")}`);
  assert.equal(new Set(afterBurst.players.map((p) => p.id)).size, 12);
  assert.ok(results.every((s) => s.epoch === afterBurst.epoch), "a join must not invent a new room and drop the others");
  console.log(`concurrent joins: same-second pair kept both; 12-join burst kept all 12, one epoch`);
}

/** A stale empty board (the unsaved epoch a poll used to invent) must not wipe a roster that already joined. */
async function testStaleInventedBoardDoesNotWipeAJoin() {
  const redis = fakeRedis(() => 2);
  const now = Date.now();
  await mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(1), name: "Snow Fox", tree: null }, now));
  const saved = await readFromRedis(redis);
  // A late poll that started before the join must retry and keep Snow Fox, not save a newer empty epoch.
  const raced = await Promise.all([
    mutateWithScripts(redis, (current) => current),
    mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(2), name: "Star Bright", tree: null }, now + 1)),
  ]);
  const after = await readFromRedis(redis);
  assert.ok(after.players.some((p) => p.name === "Snow Fox"));
  assert.ok(after.players.some((p) => p.name === "Star Bright"));
  assert.equal(after.players.length, 2);
  assert.equal(after.epoch, saved.epoch);
  assert.ok(raced.every((s) => s.players.length >= 1));
  console.log("stale invented board: both racers still there, same room epoch");
}


const OLD_V2_BOARD = JSON.stringify({
  v: 2,
  revision: 44,
  phase: "lobby",
  players: [{ id: "old", name: "Old Fox" }],
  picks: {},
  using: [],
  coal: [],
  throws: [],
  clockMinutes: 30,
});

/** Same self-heal and normal paths, but eval/get auto-parse JSON the way real Upstash does. */
async function testUpstashAutoParseSelfHealAndNormalPath() {
  const data = winterKey("winter-board");
  const token = `${data}:token`;

  const badJson = fakeRedis(() => 1, { [data]: "{not-json", [token]: "stale-token" }, true);
  const healed = await readFromRedis(badJson);
  assert.equal(healed.v, 3);
  assert.equal(isBoardState(healed), true);
  assert.equal(healed.players.length, 0);
  assert.notEqual(badJson.kv.get(token), "stale-token", "a stale token is replaced with the new room");
  const healedAgain = await readFromRedis(badJson);
  assert.equal(healedAgain.epoch, healed.epoch);

  const v2 = fakeRedis(() => 1, { [data]: OLD_V2_BOARD, [token]: "old-token" }, true);
  const fromV2 = await readFromRedis(v2);
  assert.equal(fromV2.v, 3);
  assert.equal(isBoardState(fromV2), true);
  assert.equal(fromV2.players.length, 0, "an old v:2 board is replaced with a fresh room");
  assert.notEqual(v2.kv.get(data), OLD_V2_BOARD);

  let calls = 0;
  const raced = fakeRedis(() => {
    calls += 1;
    return calls === 2 ? 40 : 1;
  }, { [data]: "{not-json", [token]: "stale" }, true);
  const heal = readFromRedis(raced);
  const valid = joinBoard(freshBoard(), { playerId: playerId(1), name: "Snow Fox", tree: null }, Date.now());
  assert.equal(isBoardState(valid), true);
  await sleep(10);
  raced.kv.set(data, JSON.stringify(valid));
  raced.kv.set(token, "winner-token");
  const kept = await heal;
  assert.equal(kept.v, 3);
  assert.equal(kept.players.length, 1);
  assert.equal(kept.players[0].name, "Snow Fox");
  assert.equal(raced.kv.get(data), JSON.stringify(valid), "the concurrent valid board was not clobbered");

  const redis = fakeRedis(() => 1, {}, true);
  const created = await readFromRedis(redis);
  assert.equal(created.v, 3);
  assert.equal(isBoardState(created), true);
  assert.equal(created.players.length, 0);
  const joined = await mutateWithScripts(redis, (s) => joinBoard(s, { playerId: playerId(2), name: "Ice Owl", tree: null }, Date.now()));
  assert.equal(joined.epoch, created.epoch);
  assert.equal(joined.players.length, 1);
  assert.equal(joined.players[0].name, "Ice Owl");
  const reread = await readFromRedis(redis);
  assert.equal(reread.epoch, created.epoch);
  assert.equal(reread.players.length, 1);
  const started = await mutateWithScripts(redis, (s) => applyHost(s, { action: "start" }, { now: Date.now() }));
  assert.equal(started.phase, "pick");
  const afterStart = await readFromRedis(redis);
  assert.equal(afterStart.phase, "pick");
  assert.equal(afterStart.players[0].name, "Ice Owl");
  console.log("upstash auto-parse: bad JSON and v:2 are replaced; a concurrent valid board is kept; create/read/mutate works");
}

testThirteenPollsAtTheDeadline()
  .then(testElfEndsOnce)
  .then(testPlayersLeaveTimersToTheBigScreen)
  .then(testHostListKeepsGrowingWhileItsPageStaysOpen)
  .then(testIdleRoundsAdvanceOnHostPollsAlone)
  .then(testConcurrentJoinsKeepTheWholeRoster)
  .then(testStaleInventedBoardDoesNotWipeAJoin)
  .then(testHostPicksUpJoinsAfterClearWithoutReload)
  .then(testCodeCheckerIsNewerCases)
  .then(testInventedReadsShareOneEpochAndNeverOverwrite)
  .then(testUnreadableBoardIsReplacedAndAConcurrentValidBoardIsKept)
  .then(testUpstashAutoParseSelfHealAndNormalPath)
  .then(
    () => console.log("winter-board poll tests passed"),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );

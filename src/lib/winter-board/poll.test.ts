import assert from "node:assert/strict";

import { applyHost, BoardError, ELF_MAX_PER_GAME, ELF_MS, freshBoard, joinBoard, needsTick, pick, ROUND_MS, SHOW_MS, tick, type BoardState } from "./logic";
import { PLAYER_SETTLE_LAG_MS, pollBoard, type BoardStore } from "./poll";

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

testThirteenPollsAtTheDeadline()
  .then(testElfEndsOnce)
  .then(testPlayersLeaveTimersToTheBigScreen)
  .then(
    () => console.log("winter-board poll tests passed"),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );

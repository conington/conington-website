import assert from "node:assert/strict";

import { BoardError, currentPlayer, freshBoard, joinBoard, needsTick, roll, TURN_MS, type BoardState } from "./logic";
import { pollBoard, type BoardStore } from "./poll";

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

async function testThirteenPollsAtTheDeadline() {
  let state = freshBoard();
  state = joinBoard(state, { playerId: P1, name: "Snow Fox", tree: "pine" }, 1);
  state = joinBoard(state, { playerId: P2, name: "Ice Owl", tree: "ice" }, 2);
  state = joinBoard(state, { playerId: P3, name: "Elf Nine", tree: "snowy" }, 3);
  // Snow Fox rolls a 4 and then does nothing for 20 seconds.
  state = roll(state, P1, { random: () => 0.6, now: T0 });
  assert.equal(state.turnTotal, 4);
  const deadline = T0 + TURN_MS;
  assert.ok(needsTick(state, deadline));

  for (const tries of [25, 2]) {
    // 25 tries is the real store. 2 tries makes most polls find the lock busy.
    const fake = fakeStore(state, tries);
    const results = await Promise.allSettled(Array.from({ length: 13 }, () => pollBoard(fake.store, deadline)));
    // No poll fails: a busy lock answers with the state it read.
    assert.deepEqual(
      results.filter((r) => r.status === "rejected").map((r) => String((r as PromiseRejectedResult).reason)),
      [],
      `tries ${tries}: no poll throws`,
    );
    // The timeout was applied exactly once: one write, Snow Fox banked 4, and Ice Owl is up.
    const saved = fake.saved();
    assert.equal(fake.stats().writes, 1, `tries ${tries}: one write`);
    assert.equal(saved.turns, state.turns + 1, "one turn passed, not 13");
    assert.equal(saved.players.find((p) => p.id === P1)?.pos, 4);
    assert.equal(currentPlayer(saved)?.id, P2);
    assert.match(saved.last?.text ?? "", /^Out of time, so Snow Fox stops\. Moved 4\./);
    assert.equal(needsTick(saved, deadline), false);
    // Every poll got a usable state: either the settled one or the one it read before.
    for (const r of results) {
      assert.equal(r.status, "fulfilled");
      if (r.status === "fulfilled") assert.ok(r.value.turns === state.turns || r.value.turns === state.turns + 1);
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

testThirteenPollsAtTheDeadline().then(
  () => console.log("winter-board poll tests passed"),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);

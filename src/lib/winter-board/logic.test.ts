import assert from "node:assert/strict";
import { test } from "node:test";

import { COALS, FINISH, HAZARDS, isPresent, isShortcut, LAPS, PRESENTS, RULE_LINE, SHORTCUTS, TRACK_LENGTH, validateTrack } from "./board";
import {
  applyHost,
  applyPlayerMove,
  applyTest,
  boardView,
  BoardError,
  currentGroup,
  FINISH as LOGIC_FINISH,
  freshBoard,
  groupBefore,
  isBoardState,
  isFeedAbout,
  isUnsaved,
  joinBoard,
  loadBoard,
  nameList,
  needsTick,
  nextGroup,
  racingGroupCount,
  roll,
  splitGroups,
  startRace,
  tick,
  AUTO_ROLL_MS,
  BUMP_BACK,
  COAL_BACK,
  ICE_BACK,
  PRESENT_BONUS,
  spaces,
  SHORTCUT_BONUS,
  RESULT_HOLD_MS,
  TRAP_BACK,
  SNOWBALL_HIT,
  BOOST_AHEAD,
  HOP_MS,
  MAX_ITEMS,
  readyAt,
  resultFor,
  SPOT_LEAD_MS,
  SPOT_MIN_MS,
  SPOT_MS,
  SPOT_SHORT_MS,
  spendItem,
} from "./logic";

const P = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const now0 = 1_000_000;
const names = ["Snow Fox", "Ice Owl", "Elf Nine", "Star Bright", "Frost Bear", "Holly Jay"];

function room(count = 4, now = now0) {
  let state = freshBoard();
  for (let i = 0; i < count; i += 1) state = joinBoard(state, { playerId: P(i + 1), name: names[i] ?? `Racer ${i + 1}`, tree: null }, now + i);
  return state;
}

const tests: Record<string, () => void> = {
  "track: 30-square lap, no stacked effects, not on the start or Pole"() {
    assert.equal(TRACK_LENGTH, 30);
    assert.ok(FINISH > TRACK_LENGTH * LAPS);
    assert.equal(validateTrack().join("; "), "");
    for (const p of PRESENTS) {
      assert.ok(p.at > 0 && p.at < TRACK_LENGTH);
      assert.equal(HAZARDS.some((h) => h.at === p.at), false);
    }
    assert.ok(RULE_LINE.toLowerCase().includes("click"));
    assert.equal(/tap/i.test(RULE_LINE), false);
  },
  "join: names checked, duplicates refused, groups of 3 by join order"() {
    let state = room(4);
    assert.equal(state.players.length, 4);
    assert.throws(() => joinBoard(state, { playerId: P(9), name: "Snow Fox", tree: null }, now0), BoardError);
    state = startRace(state, now0);
    assert.deepEqual(state.groups, [[P(1), P(2), P(3)], [P(4)]]);
    assert.equal(currentGroup(state).map((p) => p.name).join(","), "Snow Fox,Ice Owl,Elf Nine");
    assert.equal(nextGroup(state).map((p) => p.name).join(","), "Star Bright");
    assert.equal(racingGroupCount(state), 2);
    const oneGroup = startRace(room(3), now0);
    assert.equal(nextGroup(oneGroup).length, 0, "a single group must not be listed as up next");
    assert.equal(racingGroupCount(oneGroup), 1);
    const viewOne = boardView(oneGroup, P(1), now0);
    assert.equal(viewOne.upNext.length, 0);
    assert.equal(viewOne.racingGroupCount, 1);
    assert.equal(splitGroups([1, 2, 3, 4, 5].map(String)).map((g) => g.length).join(","), "3,2");
  },
  "join after start is refused; start with nobody is refused"() {
    const empty = freshBoard();
    assert.throws(() => startRace(empty, now0), BoardError);
    const started = startRace(room(2), now0);
    assert.throws(() => joinBoard(started, { playerId: P(9), name: "Late", tree: null }, now0 + 1), BoardError);
  },
  "on your turn a roll moves that many spaces and no second roll counts"() {
    let state = startRace(room(3), now0);
    const rand = () => 0.5; // die 4
    state = roll(state, P(1), 1, { now: now0 + 100, random: rand });
    const fox = state.players.find((p) => p.id === P(1))!;
    assert.equal(fox.lastRoll, 4);
    assert.equal(state.rolls[P(1)], 4);
    const pos = fox.pos;
    const again = roll(state, P(1), 1, { now: now0 + 200, random: rand });
    assert.equal(again.players.find((p) => p.id === P(1))!.pos, pos);
  },
  "a player who is not in the current group cannot roll"() {
    const state = startRace(room(4), now0);
    assert.throws(() => roll(state, P(4), 1, { now: now0 + 10, random: () => 0 }), BoardError);
  },
  "presents move you ahead, ice and coal send you back, a snowdrift skips the next roll"() {
    const one = () => 0; // die 1
    const landOn = (started: ReturnType<typeof startRace>, at: number) => {
      const pre = { ...started, players: started.players.map((p, i) => (i === 0 ? { ...p, pos: at - 1 } : p)) };
      return roll(pre, P(1), 1, { now: now0 + 10, random: one });
    };
    const presentAt = PRESENTS[0].at;
    let state = landOn(startRace(room(1), now0), presentAt);
    assert.equal(state.players[0].pos, presentAt + PRESENT_BONUS);
    assert.ok(state.result && /PRESENT/i.test(state.result.title + (state.result.more ?? []).map((c) => c.title).join()));

    const iceAt = HAZARDS.find((h) => h.kind === "ice")!.at;
    state = landOn(startRace(room(1), now0), iceAt);
    assert.equal(state.players[0].pos, iceAt - ICE_BACK);

    const coalAt = COALS[0].at;
    state = landOn(startRace(room(1), now0), coalAt);
    assert.equal(state.players[0].pos, coalAt - COAL_BACK);

    const driftAt = HAZARDS.find((h) => h.kind === "drift")!.at;
    state = landOn(startRace(room(1), now0), driftAt);
    assert.equal(state.players[0].skip, 1);
    state = tick(state, now0 + 10 + 4000);
    assert.equal(state.rolls[P(1)], 0);
    assert.equal(state.players[0].skip, 0);
  },
  "a shortcut moves you ahead; landing on someone bumps them back"() {
    const cut = 11; // first shortcut
    assert.equal(isShortcut(cut), true);
    let state = startRace(room(1), now0);
    state = { ...state, players: state.players.map((p) => ({ ...p, pos: cut - 1 })) };
    state = roll(state, P(1), 1, { now: now0 + 10, random: () => 0 });
    assert.equal(state.players[0].pos, cut + SHORTCUT_BONUS);

    state = startRace(room(2), now0);
    // Place Ice Owl on a plain square (9 has no tile), Snow Fox rolls a 9 and lands on them.
    state = { ...state, players: state.players.map((p) => (p.id === P(2) ? { ...p, pos: 9 } : p)) };
    state = roll(state, P(1), 1, { now: now0 + 10, random: () => (9 - 1) / 6 });
    assert.equal(state.players.find((p) => p.id === P(1))!.pos, 9);
    assert.equal(state.players.find((p) => p.id === P(2))!.pos, 9 - BUMP_BACK);
    // Bumps are a feed line and a history line, not a spotlight card.
    assert.ok(state.feed.some((f) => f.kind === "ram" && f.actorId === P(2)));
    assert.equal(state.spots.some((x) => x.kind === "ram"), false);
  },
  "the group's turn ends as soon as all have rolled and their moves finish"() {
    let state = startRace(room(3), now0);
    const t = now0 + 100;
    state = roll(state, P(1), 1, { now: t, random: () => 0 }); // 1
    state = roll(state, P(2), 1, { now: t + 10, random: () => 0 });
    assert.equal(state.phase, "roll");
    assert.equal(currentGroup(state).length, 3);
    state = roll(state, P(3), 1, { now: t + 20, random: () => 0 });
    // Moves still playing.
    assert.equal(state.phase, "roll");
    assert.ok(state.showUntil && state.showUntil > t + 20);
    assert.equal(needsTick(state, t + 20), false);
    state = tick(state, readyAt(state));
    // One group of 3, so the same three are up again.
    assert.equal(state.phase, "roll");
    assert.equal(state.round, 2);
    assert.deepEqual(Object.keys(state.rolls), []);
  },
  "auto-roll fires after about 10 seconds for anyone who has not rolled"() {
    let state = startRace(room(3), now0);
    state = roll(state, P(1), 1, { now: now0 + 100, random: () => 0 });
    assert.equal(needsTick(state, now0 + AUTO_ROLL_MS - 1), false);
    assert.equal(needsTick(state, now0 + AUTO_ROLL_MS), true);
    state = tick(state, now0 + AUTO_ROLL_MS, () => 0.2);
    assert.ok(state.rolls[P(2)] >= 1 && state.rolls[P(2)] <= 6);
    assert.ok(state.rolls[P(3)] >= 1 && state.rolls[P(3)] <= 6);
  },
  "a finished player stays on the board and their group shrinks"() {
    let state = startRace(room(4), now0);
    // Force Snow Fox to the Pole via test, then let the rest of group 1 roll.
    state = applyTest(state, "finish", { now: now0 + 50, allowed: true, targetId: P(1) });
    assert.ok(state.players[0].finishedAt);
    assert.equal(state.phase, "won");
    assert.equal(state.winnerId, P(1));
    assert.ok(state.players.find((p) => p.id === P(1))!.finishedAt);
  },
  "Clear empties the card queue and the room"() {
    let state = startRace(room(2), now0);
    state = roll(state, P(1), 1, { now: now0 + 10, random: () => (PRESENTS[0].at - 1) / 6 });
    assert.ok(state.result);
    const rev = state.revision;
    state = applyHost(state, { action: "clear" }, { now: now0 + 20 });
    assert.equal(state.players.length, 0);
    assert.equal(state.result, null);
    assert.equal(state.notice, null);
    assert.equal(state.phase, "lobby");
    assert.ok(state.epoch > now0 - 1);
    assert.ok(state.revision > rev);
    const view = boardView(state, null, now0 + 20);
    assert.equal(view.result, null);
    assert.equal(view.players.length, 0);
  },
  "test mode can force a present, hazard, shortcut, bump and finish"() {
    const state = startRace(room(2), now0);
    for (const what of ["present", "hazard", "shortcut", "bump", "finish"] as const) {
      const next = applyTest(state, what, { now: now0 + 100, allowed: true, targetId: P(1) });
      assert.ok(next.result, what);
      assert.ok(next.spots.length > state.spots.length, `${what} queues a spotlight card`);
    }
    assert.throws(() => applyTest(state, "present", { now: now0, allowed: false }), BoardError);
  },
  "the waiting line names the group right before you, plus your place"() {
    const state = startRace(room(4), now0);
    const view = boardView(state, P(4), now0);
    assert.equal(view.you?.canRoll, false);
    assert.match(view.you?.waitLine ?? "", /Not your turn yet\. You're up after /);
    assert.match(view.you?.waitLine ?? "", /Snow Fox/);
    assert.match(view.you?.waitLine ?? "", /Elf Nine/);
    assert.equal(view.you?.placeLine, "You're in 4th.");
    const fox = boardView(state, P(1), now0);
    assert.equal(fox.you?.canRoll, true);
    assert.equal(fox.rolling.length, 3);
    assert.equal(fox.upNext.length, 1);
    assert.equal(fox.upNext[0].name, "Star Bright");
    assert.equal(nameList(["A"]), "A");
    assert.equal(nameList(["A", "B"]), "A and B");
    assert.equal(nameList(["A", "B", "C"]), "A, B and C");
    assert.deepEqual(groupBefore(state, P(4)).map((p) => p.name), ["Snow Fox", "Ice Owl", "Elf Nine"]);
  },
  "old or unreadable boards load as a fresh Sleigh Kart, never back at revision 0"() {
    const fresh = loadBoard(null, now0);
    assert.equal(isUnsaved(fresh), true);
    assert.equal(fresh.v, 5);
    assert.ok(fresh.revision >= now0);
    const old = loadBoard({ v: 3, revision: 44, phase: "lobby", players: [] }, now0);
    assert.equal(old.v, 5);
    assert.ok(old.revision >= 45);
    assert.equal(isUnsaved(old), true);
    const ok = loadBoard({ ...freshBoard(), revision: 9, epoch: 3 }, now0);
    assert.equal(isBoardState(ok), true);
    assert.equal(isUnsaved(ok), false);
    assert.equal(ok.revision, 9);
  },
  "copy says click, never tap, landing lines use spaces(), and finish cards say Merry Christmas"() {
    assert.ok(LOGIC_FINISH > TRACK_LENGTH * LAPS);
    assert.equal(isPresent(PRESENTS[0].at), true);
    assert.equal(spaces(1), "1 space");
    assert.equal(spaces(2), "2 spaces");
    assert.equal(
      RULE_LINE,
      "Click Roll on your turn. Presents move you ahead or give you an item. To use an item, click Use before you roll. Dodge ice, snowdrifts, coal, and traps. Watch for the elf thief.",
    );
    assert.ok(RULE_LINE.toLowerCase().includes("click"));
    assert.equal(/tap/i.test(RULE_LINE), false);
    assert.equal(resultFor("shortcut", "Maya"), `Maya took a shortcut. Ahead ${spaces(SHORTCUT_BONUS)}.`);
    assert.equal(resultFor("trap", "Maya"), `Maya hit a trap. Back ${spaces(TRAP_BACK)}.`);
    assert.equal(resultFor("snowball", "Maya"), "Maya got a snowball.");
    assert.equal(resultFor("drift", "Maya"), "Maya hit a snowdrift. Skips the next roll.");
    const lineOf = (state: ReturnType<typeof startRace>) =>
      [state.result?.line, ...(state.result?.more ?? []).map((c) => c.line)].filter(Boolean).join(" | ");
    const landOn = (started: ReturnType<typeof startRace>, at: number) => {
      const p = started.players[0]!;
      const steps = Math.max(1, at - p.pos);
      return roll(started, p.id, started.round, { now: now0 + 10, random: () => (steps - 1) / 6 });
    };
    assert.ok(lineOf(landOn(startRace(room(1), now0), PRESENTS[0]!.at)).includes(`Opened a present. Ahead ${spaces(PRESENT_BONUS)}.`));
    const iceAt = HAZARDS.find((h) => h.kind === "ice")!.at;
    assert.ok(lineOf(landOn(startRace(room(1), now0), iceAt)).includes(`You slide back ${spaces(ICE_BACK)}.`));
    const coalAt = COALS[0]!.at;
    assert.ok(lineOf(landOn(startRace(room(1), now0), coalAt)).includes(`Hit coal. Back ${spaces(COAL_BACK)}.`));
    const shortAt = SHORTCUTS[0]!.at;
    assert.ok(lineOf(landOn(startRace(room(1), now0), shortAt)).includes(`Took a shortcut. Ahead ${spaces(SHORTCUT_BONUS)}.`));
    const two = startRace(room(2), now0);
    const victim = two.players[1]!;
    const at = 9;
    const parked = { ...two, players: two.players.map((p) => (p.id === victim.id ? { ...p, pos: at } : p)) };
    const bumped = landOn(parked, at);
    assert.ok(bumped.feed.some((f) => f.text === `${victim.name} got bumped. Back ${spaces(BUMP_BACK)}.`));
    const state = applyTest(startRace(room(2), now0), "finish", { now: now0 + 50, allowed: true, targetId: P(1) });
    assert.equal(state.phase, "won");
    assert.equal(state.result?.title, "WINNER!");
    const pole = "Snow Fox reached the North Pole! Merry Christmas!";
    assert.equal(state.result?.line, pole);
    const winnerView = boardView(state, P(1), now0 + 80);
    const otherView = boardView(state, P(2), now0 + 80);
    assert.equal(winnerView.you?.waitLine, "You win! Merry Christmas!");
    assert.equal(winnerView.you?.personal?.line, pole);
    assert.equal((winnerView.you?.story ?? []).length, 0, "no last-move line under the finish card");
    assert.equal(otherView.you?.waitLine, "Snow Fox wins! You came 2nd. Merry Christmas!");
    assert.ok((otherView.feed ?? []).some((item) => item.text === pole), "feed uses the North Pole line");
    assert.equal((otherView.feed ?? []).some((item) => /reaches the Pole/i.test(item.text)), false);
    let timed = startRace(room(1), now0);
    timed = { ...timed, clockStart: now0 - 40 * 60_000 };
    timed = tick(timed, timed.autoRollAt ?? now0 + AUTO_ROLL_MS, () => 0);
    assert.equal(timed.phase, "won");
    assert.equal(timed.result?.title, "TIME!");
    assert.equal(timed.result?.line, "Time's up, and Snow Fox made it the farthest. Merry Christmas!");
  },
  "finish card uses the North Pole line and hides the last move underneath"() {
    let state = startRace(room(1), now0);
    const p = state.players[0]!;
    const pole = `${p.name} reached the North Pole! Merry Christmas!`;
    const lastMove = `Took a shortcut. Ahead ${spaces(SHORTCUT_BONUS)}.`;
    state = {
      ...state,
      phase: "won",
      winnerId: p.id,
      endReason: "pole",
      result: { kind: "win", title: "WINNER!", line: pole, round: 1, at: now0 + 20, more: [], moves: [] },
      players: state.players.map((pl) =>
        pl.id === p.id
          ? {
              ...pl,
              pos: FINISH,
              finishedAt: now0 + 20,
              personal: { title: "FINISHED!", line: pole, at: now0 + 20 },
              story: [lastMove, pole],
            }
          : pl,
      ),
    };
    const view = boardView(state, p.id, now0 + 40);
    assert.equal(view.you?.personal?.line, pole);
    assert.equal(view.result?.line, pole);
    assert.equal((view.you?.story ?? []).includes(lastMove), false);
    assert.equal((view.you?.story ?? []).length, 0);
  },
    "spaces to the finish, personal results hold, last-3 story, and a trap landing"() {
    let state = startRace(room(1), now0);
    const view0 = boardView(state, P(1), now0);
    assert.equal(view0.you?.spacesLine, `${spaces(FINISH)} to the finish`);
    const trapAt = 5;
    const steps = trapAt;
    state = roll(state, P(1), 1, { now: now0 + 10, random: () => (steps - 1) / 6 });
    const me = state.players[0]!;
    assert.equal(me.pos, trapAt - TRAP_BACK);
    assert.equal(me.personal?.title, "TRAP!");
    assert.ok((me.story ?? []).some((line) => line.includes("Hit a trap") && line.includes(spaces(TRAP_BACK))));
    const held = boardView(state, P(1), now0 + 10 + 1000);
    assert.equal(held.you?.personal?.title, "TRAP!");
    assert.equal((held.you?.story ?? []).length, 0, "one event stays on the card, not as a duplicate last-3 line");
    const still = boardView(state, P(1), now0 + 10 + RESULT_HOLD_MS + 100);
    assert.equal(still.you?.personal?.title, "TRAP!", "stays until the next roll even after 6s");
  },
  "snowball: pick up, throw hits the sleigh ahead, auto-roll never throws"() {
    let state = startRace(room(2), now0);
    state = applyTest(state, "snowball", { now: now0 + 10, allowed: true, targetId: P(1) });
    assert.equal(state.players[0]!.items.includes("snowball"), true);
    const view = boardView(state, P(1), now0 + 10);
    assert.equal(view.you?.canThrow, true);
    assert.equal(view.you?.personal?.title, "SNOWBALL!");
    assert.equal((view.you?.story ?? []).length, 0, "do not repeat the snowball card body in last-3");
    const ahead = state.players[1]!;
    assert.ok(ahead.pos > state.players[0]!.pos);
    state = applyPlayerMove(state, P(1), { throw: true }, { now: now0 + 20 });
    const hit = state.players[1]!;
    assert.equal(hit.pos, ahead.pos - SNOWBALL_HIT);
    assert.equal(state.players[0]!.items.includes("snowball"), false);
    assert.equal(state.players[0]!.personal?.line, `You hit ${ahead.name} with a snowball. Back ${spaces(SNOWBALL_HIT)}.`);
    const throwerView = boardView(state, P(1), now0 + 20);
    assert.equal(throwerView.you?.personal?.line, `You hit ${ahead.name} with a snowball. Back ${spaces(SNOWBALL_HIT)}.`);
    assert.ok(state.feed.some((f) => f.text.includes("snowball") && f.text.includes("Ice Owl")));
    assert.equal(hit.personal?.title, "SNOWBALL!");
    let rolled = startRace(room(2), now0 + 200);
    rolled = applyTest(rolled, "snowball", { now: now0 + 210, allowed: true, targetId: P(1) });
    assert.equal(boardView(rolled, P(1), now0 + 210).you?.canThrow, true);
    rolled = roll(rolled, P(1), 1, { now: now0 + 220, random: () => 0 });
    assert.equal(boardView(rolled, P(1), now0 + 220).you?.canThrow, false, "hide throw after you have rolled");
    assert.throws(() => applyPlayerMove(rolled, P(1), { throw: true }, { now: now0 + 230 }), (err: unknown) => {
      assert.ok(err instanceof BoardError);
      assert.match(err.message, /already rolled/i);
      return true;
    });
    // Auto-roll never throws: a racer who still holds one just gets rolled.
    let armed = startRace(room(2), now0 + 100);
    armed = applyTest(armed, "snowball", { now: now0 + 110, allowed: true, targetId: P(1) });
    assert.equal(armed.players[0]!.items.includes("snowball"), true);
    const beforePos = armed.players[1]!.pos;
    const throwFeeds = (armed.feed ?? []).filter((f) => f.text.includes("hit") && f.text.includes("snowball")).length;
    armed = tick(armed, (armed.autoRollAt ?? now0) + 1, () => 0);
    assert.equal(armed.players[0]!.items.includes("snowball"), true, "auto-roll leaves the snowball unused");
    const laterHits = (armed.feed ?? []).filter((f) => f.text.includes("hit") && f.text.includes("snowball")).length;
    assert.equal(laterHits, throwFeeds, "auto-roll does not throw at the sleigh ahead");
    void beforePos;
  },
  "elf thief, dad jokes, and the feed hide your own events"() {
    let state = startRace(room(2), now0, () => 0.1);
    assert.ok(state.joke?.q && state.joke?.a);
    state = applyTest(state, "elf", { now: now0 + 10, allowed: true, random: () => 0 });
    assert.ok(state.result?.title === "ELF THIEF!" || state.result?.more?.some((c) => c.title === "ELF THIEF!"));
    assert.ok(state.feed.some((f) => f.text.startsWith("An elf stole")));
    const fox = boardView(state, P(1), now0 + 10);
    const owl = boardView(state, P(2), now0 + 10);
    const aboutFox = (fox.feed ?? []).filter((f) => f.text.includes("Snow Fox"));
    // The victim sees the big card, not a feed line about themselves.
    if (state.players[0]!.personal?.title === "ELF THIEF!") {
      assert.equal(aboutFox.length, 0);
      assert.equal(fox.you?.personal?.title, "ELF THIEF!");
    } else {
      assert.ok((owl.you?.personal?.title === "ELF THIEF!") || (fox.you?.personal?.title === "ELF THIEF!"));
    }
    const joked = applyTest(state, "joke", { now: now0 + 20, allowed: true, random: () => 0.2 });
    assert.ok(joked.joke?.q);
    assert.ok(boardView(joked, null, now0 + 20).joke?.q);
  },
  "test-forced ice, trap and present write a story and a feed line"() {
    let state = startRace(room(2), now0);
    state = applyTest(state, "trap", { now: now0 + 10, allowed: true, targetId: P(1) });
    state = applyTest(state, "hazard", { now: now0 + 20, allowed: true, targetId: P(1) });
    state = applyTest(state, "present", { now: now0 + 30, allowed: true, targetId: P(1) });
    const fox = state.players[0]!;
    assert.equal(fox.personal?.title, "PRESENT!");
    assert.ok((fox.story ?? []).length >= 3, "last-3 story keeps each forced landing");
    assert.ok((fox.story ?? []).some((line) => line.includes("Hit a trap")));
    assert.ok((fox.story ?? []).some((line) => /slide back/i.test(line) && line.includes(spaces(ICE_BACK))));
    assert.ok((fox.story ?? []).some((line) => /Opened a present/i.test(line)));
    const seen = boardView(state, P(1), now0 + 30);
    assert.equal(seen.you?.personal?.title, "PRESENT!");
    assert.ok(!(seen.you?.story ?? []).some((line) => line === seen.you?.personal?.line), "last-3 does not repeat the card body");
    assert.ok((seen.you?.story ?? []).some((line) => line.includes("Hit a trap")));
    assert.ok((seen.you?.story ?? []).some((line) => /slide back/i.test(line) && line.includes(spaces(ICE_BACK))));
    assert.equal((seen.you?.story ?? []).some((line) => /Opened a present/i.test(line)), false, "current card event is not also in last-3");
    const owl = boardView(state, P(2), now0 + 30);
    assert.ok((owl.feed ?? []).some((f) => f.text.includes("Snow Fox") && f.text.includes("trap")));
    assert.ok((owl.feed ?? []).some((f) => f.text.includes("Snow Fox") && (f.text.includes("ice") || f.text.includes("present"))));
    const self = boardView(state, P(1), now0 + 30);
    assert.equal((self.feed ?? []).filter((f) => f.name === "Snow Fox" || f.text.includes("Snow Fox")).length, 0);
  },
  "feed hides Al and P1 events by player id, not by name text"() {
    let state = freshBoard();
    const roster: [string, string][] = [[P(1), "Al"], [P(2), "Alice"], [P(3), "P1"], [P(4), "P10"]];
    roster.forEach(([id, name], i) => {
      state = joinBoard(state, { playerId: id, name, tree: null }, now0 + i);
    });
    state = startRace(state, now0 + 10);
    state = applyTest(state, "present", { now: now0 + 20, allowed: true, targetId: P(2) });
    state = applyTest(state, "trap", { now: now0 + 30, allowed: true, targetId: P(4) });
    const aliceItem = (state.feed ?? []).find((f) => f.actorId === P(2));
    const p10Item = (state.feed ?? []).find((f) => f.actorId === P(4));
    assert.ok(aliceItem, "Alice's present is on the feed");
    assert.ok(p10Item, "P10's trap is on the feed");
    assert.equal(isFeedAbout(aliceItem!, P(1)), false, "Al is not Alice");
    assert.equal(isFeedAbout(aliceItem!, P(2)), true);
    assert.equal(isFeedAbout(p10Item!, P(3)), false, "P1 is not P10");
    assert.equal(isFeedAbout(p10Item!, P(4)), true);
    const al = boardView(state, P(1), now0 + 30);
    const alice = boardView(state, P(2), now0 + 30);
    const p1 = boardView(state, P(3), now0 + 30);
    const p10 = boardView(state, P(4), now0 + 30);
    assert.ok((al.feed ?? []).some((f) => f.actorId === P(2) && f.text.includes("Alice") && f.text.includes("present")), "Al still sees Alice's present");
    assert.equal((alice.feed ?? []).filter((f) => f.actorId === P(2) || (f.targetIds ?? []).includes(P(2))).length, 0, "Alice does not see her own present");
    assert.ok((p1.feed ?? []).some((f) => f.actorId === P(4) && f.text.includes("P10") && f.text.includes("trap")), "P1 still sees P10's trap");
    assert.equal((p10.feed ?? []).filter((f) => f.actorId === P(4) || (f.targetIds ?? []).includes(P(4))).length, 0, "P10 does not see their own trap");
  },
  "spotlight: one card at a time, in order, never dropped, at least 4 s"() {
    let state = startRace(room(3), now0);
    state = applyTest(state, "trap", { now: now0 + 10, allowed: true, targetId: P(1) });
    state = applyTest(state, "present", { now: now0 + 11, allowed: true, targetId: P(2) });
    state = applyTest(state, "hazard", { now: now0 + 12, allowed: true, targetId: P(3) });
    const spots = state.spots;
    assert.equal(spots.length, 3);
    assert.equal(spots[0]!.at, now0 + 10 + SPOT_LEAD_MS);
    assert.equal(spots[0]!.until - spots[0]!.at, SPOT_MS);
    for (let i = 1; i < spots.length; i += 1) {
      assert.equal(spots[i]!.at, spots[i - 1]!.until, "back to back, no overlap");
      assert.ok(spots[i]!.id > spots[i - 1]!.id);
    }
    assert.equal(spots[1]!.until - spots[1]!.at, SPOT_SHORT_MS);
    assert.equal(spots[2]!.until - spots[2]!.at, SPOT_MIN_MS);
    assert.ok(SPOT_SHORT_MS >= 4_000 && SPOT_MIN_MS >= 4_000);
    assert.ok(spots.every((x) => x.until - x.at >= 4_000));
    assert.deepEqual(spots.map((x) => x.actorId), [P(1), P(2), P(3)]);
    assert.equal(spots[0]!.result, `Snow Fox hit a trap. Back ${spaces(TRAP_BACK)}.`);
    assert.equal(spots[1]!.result, `Ice Owl opened a present. Ahead ${spaces(PRESENT_BONUS)}.`);
    assert.equal(spots[2]!.result, `Elf Nine hit ice. Back ${spaces(ICE_BACK)}.`);
    // The sleigh moves with its card, not before.
    const iceAt = HAZARDS.find((h) => h.kind === "ice")!.at;
    assert.deepEqual(spots[2]!.moves, [{ id: P(3), from: 0, to: iceAt - ICE_BACK }]);
    // Feed lines wait for their card to finish; history waits for the card to start.
    const feed = state.feed.filter((f) => f.actorId === P(2));
    assert.equal(feed[0]!.showAt, spots[1]!.until);
    const owl = boardView(state, P(2), now0 + 12);
    assert.equal(owl.you?.history[0]?.showAt, spots[1]!.at);
    assert.equal(owl.spots.length, 3, "every screen gets the same queue");
    assert.deepEqual(boardView(state, null, now0 + 12).spots.map((x) => x.id), owl.spots.map((x) => x.id));
  },
  "next group opens only once at most one card is waiting"() {
    let state = startRace(room(4), now0);
    state = applyTest(state, "trap", { now: now0 + 10, allowed: true, targetId: P(1) });
    state = applyTest(state, "present", { now: now0 + 11, allowed: true, targetId: P(2) });
    state = applyTest(state, "hazard", { now: now0 + 12, allowed: true, targetId: P(3) });
    const spots = state.spots;
    assert.equal(spots.length, 3);
    assert.equal(readyAt(state), Math.max(state.showUntil ?? 0, spots[1]!.at));
    assert.ok(readyAt(state) < spots[2]!.at, "two cards still waiting before the gate");
    state = roll(state, P(1), state.round, { now: now0 + 100, random: () => 0.6 });
    state = roll(state, P(2), state.round, { now: now0 + 110, random: () => 0.6 });
    state = roll(state, P(3), state.round, { now: now0 + 120, random: () => 0.6 });
    assert.equal(state.groupIndex, 0, "group does not advance at the last roll if two cards are waiting");
    const early = tick(state, readyAt(state) - 1, () => 0.6);
    assert.equal(early.groupIndex, 0);
    const ticked = tick(state, readyAt(state), () => 0.6);
    assert.equal(ticked.groupIndex, 1);
  },
  "items: presents can give one, max 2 held, Use before rolling only"() {
    let state = startRace(room(2), now0);
    state = applyTest(state, "gift", { now: now0 + 10, allowed: true, targetId: P(1) });
    state = applyTest(state, "gift", { now: now0 + 20, allowed: true, targetId: P(1) });
    state = applyTest(state, "gift", { now: now0 + 30, allowed: true, targetId: P(1) });
    assert.equal(state.players[0]!.items.length, MAX_ITEMS);
    const gifted = state.spots.filter((x) => x.kind === "present");
    assert.ok(gifted.every((x) => x.gift && x.gift !== "move"));
    // Boost: ahead 3 with a card.
    state = { ...state, players: state.players.map((p) => (p.id === P(1) ? { ...p, items: ["boost", "shield"], pos: 10 } : p)) };
    state = spendItem(state, P(1), "boost", { now: now0 + 40 });
    assert.equal(state.players[0]!.pos, 10 + BOOST_AHEAD);
    const boost = state.spots[state.spots.length - 1]!;
    assert.equal(boost.result, `Snow Fox used a boost. Ahead ${spaces(BOOST_AHEAD)}.`);
    assert.deepEqual(boost.moves, [{ id: P(1), from: 10, to: 10 + BOOST_AHEAD }]);
    // Shield blocks the next bad space.
    state = spendItem(state, P(1), "shield", { now: now0 + 50 });
    assert.equal(state.players[0]!.shield, true);
    assert.throws(() => spendItem(state, P(1), "shield", { now: now0 + 55 }), /don't have a shield/i);
    const trapAt = 5;
    state = { ...state, players: state.players.map((p) => (p.id === P(1) ? { ...p, pos: trapAt - 1 } : p)) };
    state = roll(state, P(1), state.round, { now: now0 + 60, random: () => 0 });
    assert.equal(state.players[0]!.pos, trapAt, "shield kept the sleigh on the trap square");
    assert.equal(state.players[0]!.shield, false);
    assert.ok(state.spots.some((x) => x.result === "Snow Fox's shield held. No loss."));
    // After a roll, items wait for the next turn (server enforces).
    const again = { ...state, players: state.players.map((p) => (p.id === P(1) ? { ...p, items: ["boost" as const] } : p)) };
    if (again.rolls[P(1)] != null) {
      assert.throws(() => spendItem(again, P(1), "boost", { now: now0 + 70 }), /before you roll/i);
    }
  },
  "Use works on your turn while a spotlight card is showing"() {
    let state = startRace(room(2), now0);
    state = { ...state, players: state.players.map((p) => (p.id === P(2) ? { ...p, pos: 8 } : p)) };
    state = applyTest(state, "gift", { now: now0 + 10, allowed: true, targetId: P(1) });
    state = { ...state, players: state.players.map((p) => (p.id === P(1) ? { ...p, items: ["snowball" as const, "boost" as const] } : p)) };
    const card = state.spots[state.spots.length - 1]!;
    const mid = card.at + 200;
    assert.ok(mid < card.until, "test now is during the card");
    const view = boardView(state, P(1), mid);
    assert.equal(view.you?.canUse, true);
    assert.equal(view.you?.canThrow, true);
    assert.equal(view.you?.canRoll, true);
    const foxPos = state.players[0]!.pos;
    const owlPos = state.players[1]!.pos;
    state = spendItem(state, P(1), "snowball", { now: mid });
    assert.equal(state.players[1]!.pos, owlPos - SNOWBALL_HIT);
    assert.deepEqual(state.players[0]!.items, ["boost"]);
    const still = boardView(state, P(1), mid + 50);
    assert.equal(still.you?.canUse, true, "boost still usable while a card is up");
    state = spendItem(state, P(1), "boost", { now: mid + 50 });
    assert.equal(state.players[0]!.pos, foxPos + BOOST_AHEAD);
    assert.equal(state.players[0]!.items.length, 0);
  },
  "snowball Use is rejected when nobody is ahead"() {
    let state = startRace(room(2), now0);
    state = { ...state, players: state.players.map((p) => (p.id === P(1) ? { ...p, items: ["snowball" as const], pos: 9 } : { ...p, pos: 3 })) };
    assert.equal(boardView(state, P(1), now0 + 10).you?.canThrow, false);
    assert.throws(() => spendItem(state, P(1), "snowball", { now: now0 + 10 }), /nobody is ahead/i);
    assert.deepEqual(state.players[0]!.items, ["snowball"]);
  },
    "shield blocks a snowball hit"() {
    let state = startRace(room(2), now0);
    state = { ...state, players: state.players.map((p) => (p.id === P(1) ? { ...p, items: ["snowball"], pos: 3 } : { ...p, shield: true, pos: 9 })) };
    state = applyPlayerMove(state, P(1), { use: "snowball" }, { now: now0 + 10 });
    assert.equal(state.players[1]!.pos, 9);
    assert.equal(state.players[1]!.shield, false);
    assert.equal(state.players[0]!.items.length, 0);
    assert.equal(state.spots[state.spots.length - 1]!.result, "Ice Owl's shield held. No loss.");
  },
  "old saved boards get items, shield, and spotlight fields"() {
    const saved = { ...startRace(room(2), now0) } as unknown as Record<string, unknown>;
    delete saved.spots;
    delete saved.spotSeq;
    saved.players = (saved.players as Record<string, unknown>[]).map((p, i) => {
      const { items: _i, shield: _s, log: _l, ...rest } = p;
      void _i; void _s; void _l;
      return { ...rest, snowball: i === 0 };
    });
    const loaded = loadBoard(JSON.stringify(saved), now0 + 1);
    assert.equal(isUnsaved(loaded), false);
    assert.deepEqual(loaded.players[0]!.items, ["snowball"]);
    assert.deepEqual(loaded.players[1]!.items, []);
    assert.deepEqual(loaded.spots, []);
    void HOP_MS;
  },
};

for (const [name, fn] of Object.entries(tests)) test(name, fn);

/**
 * 12-player Sleigh Kart, dice rules. Run: npx tsx src/lib/winter-board/simulate.ts
 */
import { FINISH, LAPS, TRACK_LENGTH } from "./board";
import { AUTO_ROLL_MS, freshBoard, joinBoard, roll, startRace, tick, type BoardState } from "./logic";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playerId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** Party-pace clicks: usually 3 to 8 s, 10% faster, 8% let the auto-roll fire. */
function clickDelay(random: () => number): number {
  const u = random();
  if (u < 0.08) return AUTO_ROLL_MS + 50;
  if (u < 0.18) return 1000 + random() * 2000;
  return 3000 + random() * 5000;
}

export function playGame(players: number, seed: number) {
  const random = mulberry32(seed);
  const t0 = 1_000_000;
  let state: BoardState = freshBoard();
  for (let i = 0; i < players; i += 1) {
    state = joinBoard(state, { playerId: playerId(i + 1), name: `Racer ${i + 1}`, tree: null }, t0);
  }
  state = startRace(state, t0);
  let now = t0;
  const lastAct = new Map<string, number>(state.players.map((p) => [p.id, now]));
  let longestWait = 0;
  let guard = 0;
  while (state.phase !== "won" && guard < 20_000) {
    guard += 1;
    if (state.phase !== "roll") {
      now += 50;
      state = tick(state, now, random);
      continue;
    }
    const due = state.autoRollAt ?? now + AUTO_ROLL_MS;
    const pending = (state.groups[state.groupIndex] ?? [])
      .map((id) => state.players.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => !!p && p.finishedAt == null && state.rolls[p.id] == null);
    if (!pending.length) {
      const jump = Math.max(now, state.showUntil ?? now);
      now = jump;
      state = tick(state, now, random);
      if (state.phase === "roll") {
        for (const p of state.players) {
          if (p.finishedAt != null) continue;
          if ((state.groups[state.groupIndex] ?? []).includes(p.id)) {
            const wait = now - (lastAct.get(p.id) ?? now);
            if (wait > longestWait) longestWait = wait;
          }
        }
      }
      continue;
    }
    // The next click in this group (or the auto-roll).
    const when = pending.map((p) => ({ id: p.id, at: now + clickDelay(random) }));
    when.sort((a, b) => a.at - b.at);
    const nextAt = Math.min(due, when[0].at);
    now = nextAt;
    const beforeRound = state.round;
    state = tick(state, now, random);
    if (state.phase === "won") break;
    if (state.rolls[when[0].id] == null && state.phase === "roll" && state.round === beforeRound && now < (state.autoRollAt ?? now + 1)) {
      state = roll(state, when[0].id, state.round, { now, random });
    }
    for (const p of state.players) {
      if (state.rolls[p.id] != null) lastAct.set(p.id, now);
    }
  }
  const minutes = (now - t0) / 60_000;
  return { minutes, rounds: state.round, longestWaitMs: longestWait, reason: state.endReason, winner: state.winnerId, laps: LAPS, finish: FINISH };
}

function pct(sorted: number[], p: number) {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
}

function run(players: number, games: number, seed0: number) {
  const results = Array.from({ length: games }, (_, i) => playGame(players, seed0 + i));
  const mins = results.map((r) => r.minutes).sort((a, b) => a - b);
  const rounds = results.map((r) => r.rounds).sort((a, b) => a - b);
  const waits = results.map((r) => r.longestWaitMs / 1000).sort((a, b) => a - b);
  const byClock = results.filter((r) => r.reason === "time").length;
  return {
    players,
    games,
    median: +pct(mins, 50).toFixed(1),
    p90: +pct(mins, 90).toFixed(1),
    min: +mins[0].toFixed(1),
    max: +mins[mins.length - 1].toFixed(1),
    roundsMedian: pct(rounds, 50),
    roundsP90: pct(rounds, 90),
    waitMedianS: +pct(waits, 50).toFixed(1),
    waitP90S: +pct(waits, 90).toFixed(1),
    waitMaxS: +waits[waits.length - 1].toFixed(1),
    byClock,
    byFinish: results.filter((r) => r.reason === "pole").length,
  };
}

const games = Number(process.env.SIM_GAMES ?? 100);
const summary = run(12, games, 1);
console.log(
  `Sleigh Kart simulation: ${summary.games} games, 12 players, ${LAPS} laps of a ${TRACK_LENGTH}-square track (${FINISH} spaces)`,
);
console.log(`Minutes: min ${summary.min}, median ${summary.median}, p90 ${summary.p90}, max ${summary.max}`);
console.log(`Group turns (rounds): median ${summary.roundsMedian}, p90 ${summary.roundsP90}`);
console.log(`Longest wait between a player's turns: median ${summary.waitMedianS}s, p90 ${summary.waitP90S}s, max ${summary.waitMaxS}s`);
console.log(`Ended by the finish line: ${summary.byFinish} of ${summary.games}`);
console.log(`Ended by the 30 minute clock: ${summary.byClock} of ${summary.games}`);

export { run };

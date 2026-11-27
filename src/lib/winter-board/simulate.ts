/**
 * Plays many 12-player Sleigh Kart races with simulated people and reports how long they take.
 * Run: npx tsx src/lib/winter-board/simulate.ts [games]
 *
 * Assumptions: each player answers in 3 to 11 seconds (3% go idle and HOLD), the round goes
 * early once everyone has picked, and every round adds the slide plus the 2 second reveal.
 * Players drive like people do: mostly speed up, ease off before hazards some of the time,
 * and use their item soon after grabbing it.
 */
import { hazardAt, HAZARDS, TRACK_LENGTH } from "./board";
import { freshBoard, joinBoard, pick, startRace, tick, armItem, ROUND_MS, SPIN_SPEED, type BoardState, type Choice } from "./logic";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hazardSoon(pos: number, speed: number): boolean {
  for (let sq = pos + 1; sq <= pos + speed + 1; sq += 1) if (hazardAt(sq)) return true;
  return false;
}

function choose(pos: number, speed: number, caution: number, random: () => number): Choice {
  if (speed + 1 >= SPIN_SPEED && hazardSoon(pos, speed + 1) && random() < caution) return speed >= SPIN_SPEED ? "down" : "hold";
  if (speed >= 5) return "hold";
  return random() < 0.75 ? "up" : "hold";
}

export function playGame(players: number, seed: number) {
  const random = mulberry32(seed);
  let now = 1_000_000;
  let state: BoardState = freshBoard();
  for (let i = 0; i < players; i += 1) state = joinBoard(state, { playerId: `p${i}`, name: `Player ${i + 1}`, tree: null }, now);
  const caution = Array.from({ length: players }, () => 0.3 + random() * 0.6);
  state = startRace(state, now);
  let rounds = 0;
  let spins = 0;
  let elves = 0;
  while (state.phase !== "won" && rounds < 1000) {
    if (state.phase === "pick") {
      rounds += 1;
      const round = state.round;
      const starts = now;
      const answers = state.players
        .map((p, i) => ({ p, i, at: random() < 0.03 ? Infinity : starts + 3000 + random() * 8000 }))
        .sort((a, b) => a.at - b.at);
      for (const a of answers) {
        if (a.at > starts + ROUND_MS || state.phase !== "pick" || state.round !== round) break;
        now = a.at;
        const me = state.players.find((p) => p.id === a.p.id)!;
        if (me.item && random() < 0.7) state = armItem(state, me.id, true, round, { now, random });
        state = pick(state, me.id, choose(me.pos, me.speed, caution[a.i], random), round, { now, random });
      }
      if (state.phase === "pick") {
        now = Math.max(now, state.roundEndsAt!);
        state = tick(state, now, random);
      }
      if (state.result?.kind === "spin") spins += state.result.moves.filter((m) => m.spun).length;
      else if (state.result) spins += state.result.moves.filter((m) => m.spun).length;
    }
    if (state.phase === "show") {
      now = state.showUntil!;
      state = tick(state, now, random);
    }
    if (state.phase === "elf") {
      elves += 1;
      now = state.elf!.endsAt;
      state = tick(state, now, random);
    }
  }
  return { minutes: (now - 1_000_000) / 60_000, rounds, spins, elves, reason: state.endReason };
}

function pct(sorted: number[], p: number) {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

if (process.argv[1]?.endsWith("simulate.ts")) {
  const games = Number(process.argv[2] ?? 2000);
  const results = Array.from({ length: games }, (_, i) => playGame(12, i + 1));
  const mins = results.map((r) => r.minutes).sort((a, b) => a - b);
  const rounds = results.map((r) => r.rounds).sort((a, b) => a - b);
  const capped = results.filter((r) => r.reason === "time").length;
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const lines = [
    `Sleigh Kart simulation: ${games} games, 12 players, track ${TRACK_LENGTH} squares, ${HAZARDS.length} hazards`,
    `Minutes: min ${mins[0].toFixed(1)}, p10 ${pct(mins, 10).toFixed(1)}, median ${pct(mins, 50).toFixed(1)}, p90 ${pct(mins, 90).toFixed(1)}, max ${mins[mins.length - 1].toFixed(1)}`,
    `Rounds: median ${pct(rounds, 50)}, p90 ${pct(rounds, 90)}`,
    `Spin outs per game: ${avg(results.map((r) => r.spins)).toFixed(1)}; elf strikes per game: ${avg(results.map((r) => r.elves)).toFixed(1)}`,
    `Ended by the 30 minute clock: ${capped} of ${games}`,
  ];
  console.log(lines.join("\n"));
}

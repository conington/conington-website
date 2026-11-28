/**
 * Plays many 12-player Sleigh Kart races with simulated people and reports how long they take.
 * Run: npx tsx src/lib/winter-board/simulate.ts [games]
 *
 * Assumptions: each player clicks a speed like a person on a Webex call (usually 8 to 15 seconds into the round,
 * some faster, a few slower; 3% sit a round out and HOLD, which makes that round wait for its timer); the round ends as soon as
 * everyone who is here has picked; every round adds the 1 second glide plus the 2 second reveal.
 * Players drive like people do: mostly speed up, steer out of a hazard's lane some of the time (or ease off), throw a snowball at the sleigh just ahead soon after grabbing one (the target
 * ducks half the time), and everyone votes when the elf shows up (8 seconds each time). At a fork about
 * half take the SHORTCUT; 60% DUCK the yeti in time.
 */
import { hazardAt, HAZARDS, TRACK_LENGTH } from "./board";
import { armItem, chooseRoute, duck, forkAhead, freshBoard, isYeti, joinBoard, pick, startRace, steer, throwSnowball, tick, voteElf, LATE_VOTE_MS, ROUND_MS, SPIN_SPEED, type BoardState, type Choice } from "./logic";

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

/**
 * How long a person takes to click a speed, from the round opening (12 people on a Webex call):
 * usually 8 to 15 seconds, some faster (3 to 8), a few slower (15 to 17.8), and 3% sit the round out.
 */
export function pickDelayMs(random: () => number): number {
  const r = random();
  if (r < 0.03) return Infinity;
  if (r < 0.13) return 3000 + random() * 5000;
  if (r < 0.2) return 15000 + random() * 2800;
  return 8000 + random() * 7000;
}

function hazardSoon(pos: number, speed: number, lane: number): boolean {
  for (let sq = pos + 1; sq <= pos + speed + 1; sq += 1) if (hazardAt(sq, lane)) return true;
  return false;
}

/** The nearest lane (one step at a time) with no hazard coming, if any. */
function safeLane(pos: number, speed: number, lane: number): number | null {
  for (const l of [lane - 1, lane + 1, lane - 2, lane + 2]) if (l >= 0 && l <= 2 && !hazardSoon(pos, speed, l)) return l;
  return null;
}

function choose(pos: number, speed: number, lane: number, caution: number, random: () => number): Choice {
  if (speed + 1 >= SPIN_SPEED && hazardSoon(pos, speed + 1, lane) && random() < caution) return speed >= SPIN_SPEED ? "down" : "hold";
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
  const playerSpins = new Map<string, number>();
  let elves = 0;
  let throws = 0;
  let hits = 0;
  let bumps = 0;
  let bumpRounds = 0;
  let countedAt = -1;
  const streak = new Map<string, number>();
  let stuckMax = 0;
  let stuckRounds = 0;
  let playerRounds = 0;
  let progress = 0;
  const countBumps = () => {
    const r = state.result;
    if (!r || r.at === countedAt) return;
    countedAt = r.at;
    const n = r.moves.filter((m) => m.rammed).length;
    bumps += n;
    if (n > 0) bumpRounds += 1;
    // Real progress every round: how far each sleigh got, and how many rounds in a row one made none.
    for (const m of r.moves) {
      const net = m.to - m.from;
      playerRounds += 1;
      progress += net;
      if (net <= 0) {
        stuckRounds += 1;
        streak.set(m.id, (streak.get(m.id) ?? 0) + 1);
        stuckMax = Math.max(stuckMax, streak.get(m.id)!);
      } else streak.set(m.id, 0);
    }
  };
  const safe = (fn: () => BoardState) => {
    try {
      state = fn();
    } catch {
      // A late click: the game refused it, same as on a real phone.
    }
  };
  while (state.phase !== "won" && rounds < 1000) {
    countBumps();
    if (state.phase === "pick") {
      rounds += 1;
      const round = state.round;
      const starts = now;
      const answers = state.players
        .map((p, i) => ({ p, i, at: starts + pickDelayMs(random) }))
        .sort((a, b) => a.at - b.at);
      for (const a of answers) {
        if (a.at > starts + ROUND_MS || state.phase !== "pick" || state.round !== round) break;
        now = a.at;
        state = tick(state, now, random);
        if (state.phase !== "pick" || state.round !== round) break;
        const me = state.players.find((p) => p.id === a.p.id)!;
        // Steer out of a hazard's lane, if there's a clear one (people miss it sometimes).
        if (hazardSoon(me.pos, me.speed + 1, me.lane) && random() < caution[a.i] + 0.1) {
          const to = safeLane(me.pos, me.speed + 1, me.lane);
          if (to != null) safe(() => steer(state, me.id, { lane: to }, round, { now, random }));
        } else if (random() < 0.25) {
          // Otherwise people wander: a quarter of the time they slide one lane over (a present, a friend, a hunch).
          const to = me.lane === 0 ? 1 : me.lane === 2 ? 1 : random() < 0.5 ? 0 : 2;
          safe(() => steer(state, me.id, { lane: to }, round, { now, random }));
        }
        if (me.item === "snowball" && random() < 0.7) {
          const ahead = state.players.filter((p) => p.id !== me.id && p.pos >= me.pos).sort((x, y) => x.pos - y.pos)[0] ?? state.players.find((p) => p.id !== me.id);
          if (ahead) {
            safe(() => throwSnowball(state, me.id, ahead.id, round, { now, random }));
            throws += 1;
            const shot = state.throws[state.throws.length - 1];
            if (shot && random() < 0.5) safe(() => duck(state, ahead.id, { now: now + 500 + random() * 1400, random }));
            else hits += 1;
          }
        } else if (me.item && me.item !== "snowball" && random() < 0.7) safe(() => armItem(state, me.id, true, round, { now, random }));
        // At a fork: about half take the SHORTCUT.
        if (forkAhead(me) != null) safe(() => chooseRoute(state, me.id, random() < 0.5 ? "short" : "safe", round, { now, random }));
        // The yeti: most people click DUCK! in time.
        const yeti = state.throws.find((t) => isYeti(t) && t.to.id === me.id && !t.ducked && !t.settled);
        if (yeti && random() < 0.6) safe(() => duck(state, me.id, { now: Math.max(now, yeti.at + 400 + random() * 1500), random }));
        const fresh = state.players.find((p) => p.id === me.id)!;
        safe(() => pick(state, me.id, choose(fresh.pos, fresh.speed, fresh.lane, caution[a.i], random), round, { now, random }));
      }
      if (state.phase === "pick") {
        now = Math.max(now, state.roundEndsAt!);
        state = tick(state, now, random);
      }
      if (state.result) {
        const spun = state.result.moves.filter((m) => m.spun);
        spins += spun.length;
        for (const m of spun) playerSpins.set(m.id, (playerSpins.get(m.id) ?? 0) + 1);
      }
    }
    if (state.phase === "show") {
      now = state.showUntil!;
      state = tick(state, now, random);
    }
    if (state.phase === "elf") {
      elves += 1;
      const elf = state.elf!;
      for (const p of state.players) {
        if (random() < 0.85) {
          const choices = elf.eligible.filter((id) => id !== p.id);
          if (choices.length === 0) continue;
          const target = choices[Math.floor(random() * choices.length)];
          safe(() => voteElf(state, p.id, target, { now: elf.at + 1000 + random() * 3500, random }));
        }
      }
      now = elf.voteEndsAt + LATE_VOTE_MS;
      state = tick(state, now, random);
      if (state.phase === "elf") {
        now = state.elf!.endsAt;
        state = tick(state, now, random);
      }
    }
  }
  countBumps();
  return { minutes: (now - 1_000_000) / 60_000, rounds, spins, playerSpins: [...playerSpins.values()], elves, throws, hits, bumps, bumpRounds, stuckMax, stuckRounds, playerRounds, progress, reason: state.endReason };
}

function pct(sorted: number[], p: number) {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}
function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? pct(s, 50) : 0;
}
/** Share of samples with 0, 1, 2, or 3+ (for spin-out totals). */
function spinDist(xs: number[]) {
  const n = xs.length || 1;
  const c0 = xs.filter((x) => x === 0).length;
  const c1 = xs.filter((x) => x === 1).length;
  const c2 = xs.filter((x) => x === 2).length;
  const c3 = xs.filter((x) => x >= 3).length;
  const pct = (c: number) => `${((100 * c) / n).toFixed(1)}%`;
  return `0: ${pct(c0)}, 1: ${pct(c1)}, 2: ${pct(c2)}, 3+: ${pct(c3)}`;
}


if (process.argv[1]?.endsWith("simulate.ts")) {
  const games = Number(process.argv[2] ?? 2000);
  const players = Number(process.argv[3] ?? 12);
  const results = Array.from({ length: games }, (_, i) => playGame(players, i + 1));
  const mins = results.map((r) => r.minutes).sort((a, b) => a - b);
  const rounds = results.map((r) => r.rounds).sort((a, b) => a - b);
  const capped = results.filter((r) => r.reason === "time").length;
  const sum = (f: (r: (typeof results)[number]) => number) => results.reduce((t, r) => t + f(r), 0);
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const lines = [
    `Sleigh Kart simulation: ${games} games, ${players} players, track ${TRACK_LENGTH} spaces, ${HAZARDS.length} hazards`,
    `Minutes: min ${mins[0].toFixed(1)}, p10 ${pct(mins, 10).toFixed(1)}, median ${pct(mins, 50).toFixed(1)}, p90 ${pct(mins, 90).toFixed(1)}, max ${mins[mins.length - 1].toFixed(1)}`,
    `Rounds: median ${pct(rounds, 50)}, p90 ${pct(rounds, 90)}`,
    `Spin outs per game: ${avg(results.map((r) => r.spins)).toFixed(1)} (${(sum((r) => r.spins) / sum((r) => r.playerRounds) * 100).toFixed(1)}% of sleigh-rounds, one per player every ${(sum((r) => r.playerRounds) / Math.max(1, sum((r) => r.spins))).toFixed(0)} rounds); elf votes per game: ${avg(results.map((r) => r.elves)).toFixed(1)}`,
    `Spin-outs per game: ${spinDist(results.map((r) => r.spins))} (median ${median(results.map((r) => r.spins))})`,
    `Spin-outs per player per game: ${spinDist(results.flatMap((r) => { const got = r.playerSpins; const missing = players - got.length; return got.concat(Array.from({ length: Math.max(0, missing) }, () => 0)); }))} (median ${median(results.flatMap((r) => { const got = r.playerSpins; const missing = players - got.length; return got.concat(Array.from({ length: Math.max(0, missing) }, () => 0)); }))})`,
    `Progress: ${(sum((r) => r.progress) / sum((r) => r.playerRounds)).toFixed(2)} spaces per sleigh per round; ${((sum((r) => r.stuckRounds) / sum((r) => r.playerRounds)) * 100).toFixed(1)}% of sleigh-rounds made no progress; longest stuck streak in any game: ${Math.max(...results.map((r) => r.stuckMax))} rounds`,
    `Snowballs thrown per game: ${avg(results.map((r) => r.throws)).toFixed(1)}; hits: ${avg(results.map((r) => r.hits)).toFixed(1)}`,
    `RAMMED per game: ${avg(results.map((r) => r.bumps)).toFixed(1)} sleighs shoved, in ${avg(results.map((r) => r.bumpRounds)).toFixed(1)} of ${avg(results.map((r) => r.rounds)).toFixed(0)} rounds (${((100 * avg(results.map((r) => r.bumpRounds))) / avg(results.map((r) => r.rounds))).toFixed(1)}% of rounds)`,
    `Ended by the 30 minute clock: ${capped} of ${games}`,
    "Bots pick like 12 people on a Webex call: usually 8 to 15 s into the round, 10% faster (3 to 8 s), 7% slower (15 to 17.8 s), 3% sit the round out (that round waits for its 18 s timer); a round ends once everyone here has picked. Bots also slide one lane over 25% of the rounds they aren't dodging a hazard. No minimum round length, 2 s reveal.",
  ];
  console.log(lines.join("\n"));
}

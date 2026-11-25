/**
 * Game-length simulation for Race to the North Pole. Not part of the site.
 * Run: npx tsx src/lib/winter-board/simulate.ts
 *
 * Plays many games with the real engine and a simple clock model of how long each click
 * takes on a Webex call. Reports how long games run with no clock, and with the 30-minute
 * clock plus the final round.
 */
import { SPACES } from "./board";
import {
  ELF_MS,
  applyHost,
  answerQuiz,
  currentPlayer,
  DEFAULT_CLOCK_MINUTES,
  freshBoard,
  joinBoard,
  roll,
  stop,
  tick,
  type BoardState,
} from "./logic";

/** Seconds per thing, for people clicking in a browser while watching a shared screen. */
export const SECONDS = {
  roll: 3, // click Roll, see the die, decide
  stop: 4, // click Stop, watch the tree move, read the square
  fork: 4,
  grinch: 6,
  joke: 3, // reading the joke before the next player rolls
  bust: 3, // the Snowed in pop-up
  handover: 2, // the next player notices it is their turn
};

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export type GameResult = { minutes: number; turns: number; byClock: boolean; finalRoundMinutes: number; leaderTurns: number; elves: number };

/**
 * `pace` scales the SECONDS table. `turnSeconds`, when set, replaces it: every turn takes that long,
 * whatever happens in it (Site Lead's model, about 15 seconds a turn).
 */
export function playGame(players: number, seed: number, clockMinutes: number | null, pace = 1, turnSeconds: number | null = null): GameResult {
  const random = rng(seed);
  let state: BoardState = freshBoard();
  for (let i = 0; i < players; i += 1) {
    state = joinBoard(state, { playerId: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, name: `Player ${i + 1}`, tree: "pine" }, 0);
  }
  if (clockMinutes != null) state = applyHost(state, { action: "clock", minutes: clockMinutes });
  else state = { ...state, clockMinutes: 100000 };
  // Each player pushes to their own comfort level, 6 to 12.
  const nerve = new Map(state.players.map((p) => [p.id, 6 + Math.floor(random() * 7)]));
  let now = 1_000_000;
  let finalStart: number | null = null;
  const step = turnSeconds == null ? pace * 1000 : 0;
  const turnsTaken = new Map<string, number>();
  const t0 = now;
  let lastElf: number | null = null;
  for (let guard = 0; guard < 100000 && state.phase === "playing"; guard += 1) {
    // The mischievous elf freezes everything for 5 seconds between turns.
    if (state.elf && state.elf.id !== lastElf) {
      lastElf = state.elf.id;
      now += ELF_MS;
    }
    state = tick(state, now);
    if (state.finalLeft && finalStart == null) finalStart = now;
    if (state.phase !== "playing") break;
    if (state.quiz) {
      for (const p of state.players) {
        if (state.quiz && state.quiz.answers[p.id] === undefined && random() < 0.8) {
          // About two in three pick the real punchline.
          const right = state.quiz.order.indexOf(0);
          const pick = random() < 0.66 ? right : (right + 1 + Math.floor(random() * 2)) % 3;
          state = answerQuiz(state, p.id, pick, now);
        }
      }
    }
    if (state.pending) {
      state = applyHost(state, { action: "choose", route: random() < 0.5 ? "icy" : "cozy" }, { now, random });
      now += step * SECONDS.fork;
      continue;
    }
    if (state.grinch) {
      const targets = state.players.filter((p) => p.id !== state.grinch?.playerId && p.gifts > 0);
      state = applyHost(state, { action: "steal", victimId: targets[0].id }, { now, random });
      now += step * SECONDS.grinch;
      continue;
    }
    const current = currentPlayer(state);
    if (!current) break;
    const turnsBefore = state.turns;
    const who = current.id;
    if (state.turnTotal >= (nerve.get(current.id) ?? 8)) {
      state = stop(state, current.id, { now, random });
      now += step * SECONDS.stop;
      if (state.last?.kind === "joke") now += step * SECONDS.joke;
    } else {
      state = roll(state, current.id, { now, random });
      now += step * SECONDS.roll;
      if (state.last?.kind === "bust") now += step * SECONDS.bust;
    }
    if (state.turns > turnsBefore) {
      now += turnSeconds == null ? step * SECONDS.handover : turnSeconds * 1000;
      turnsTaken.set(who, (turnsTaken.get(who) ?? 0) + 1);
    }
  }
  return {
    minutes: (now - t0) / 60000,
    turns: state.turns,
    byClock: state.endReason === "gifts",
    finalRoundMinutes: finalStart == null ? 0 : (now - finalStart) / 60000,
    leaderTurns: turnsTaken.get(state.winnerId ?? "") ?? 0,
    elves: state.elfCount ?? 0,
  };
}

function pct(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

export function report(games = 400, pace = 1) {
  const rows: string[] = [];
  rows.push(`Squares on the shortest walk: ${shortestWalk()}. Pace x${pace} (1 = the SECONDS table).`);
  rows.push("players | no clock: median (p25-p75) min | 30-min clock: median, p90 min | ended by clock | final round median min");
  for (const n of [4, 6, 8, 10, 12]) {
    const free = Array.from({ length: games }, (_, i) => playGame(n, 1000 + i, null, pace));
    const timed = Array.from({ length: games }, (_, i) => playGame(n, 1000 + i, DEFAULT_CLOCK_MINUTES, pace));
    const fm = free.map((g) => g.minutes);
    const tm = timed.map((g) => g.minutes);
    const clock = timed.filter((g) => g.byClock);
    const finals = timed.filter((g) => g.finalRoundMinutes > 0).map((g) => g.finalRoundMinutes);
    rows.push(
      `${String(n).padStart(7)} | ${pct(fm, 50).toFixed(1)} (${pct(fm, 25).toFixed(1)}-${pct(fm, 75).toFixed(1)}) | ${pct(tm, 50).toFixed(1)}, ${pct(tm, 90).toFixed(1)} | ${Math.round((clock.length / games) * 100)}% | ${finals.length ? pct(finals, 50).toFixed(1) : "-"}`,
    );
  }
  return rows.join("\n");
}

/** Site Lead's table: about 15 seconds a turn, 30-minute clock and final round included. */
export function turnReport(games = 400, turnSeconds = 15) {
  const rows: string[] = [];
  rows.push(`${turnSeconds} s a turn, ${games} games each, 30-minute clock with the final round.`);
  rows.push("players | median min | p90 min | median leader turns | ended by clock | final round median min | elves per game (median)");
  for (const n of [12, 10, 8, 6]) {
    const timed = Array.from({ length: games }, (_, i) => playGame(n, 5000 + i, DEFAULT_CLOCK_MINUTES, 1, turnSeconds));
    const mins = timed.map((g) => g.minutes);
    const finals = timed.filter((g) => g.finalRoundMinutes > 0).map((g) => g.finalRoundMinutes);
    rows.push(
      `${String(n).padStart(7)} | ${pct(mins, 50).toFixed(1)} | ${pct(mins, 90).toFixed(1)} | ${pct(timed.map((g) => g.leaderTurns), 50)} | ${Math.round((timed.filter((g) => g.byClock).length / games) * 100)}% | ${finals.length ? pct(finals, 50).toFixed(1) : "-"} | ${pct(timed.map((g) => g.elves), 50)}`,
    );
  }
  return rows.join("\n");
}

function shortestWalk(): number {
  let pos = 0;
  let steps = 0;
  while (SPACES[pos].next.length) {
    pos = SPACES[pos].next[0];
    steps += 1;
  }
  return steps;
}

if (process.argv[1]?.endsWith("simulate.ts")) {
  console.log(report(400, 1));
  console.log("");
  console.log(report(400, 1.6));
  console.log("");
  console.log(turnReport(400, 15));
}

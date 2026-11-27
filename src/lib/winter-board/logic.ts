import { hazardAt, HAZARDS, isPresent, JOKES, OVERSHOOT, PRESENTS, TRACK_LENGTH, type HazardKind } from "./board";
import { assignTree } from "./trees";

/**
 * Sleigh Kart: everyone drives at once. Each round every player secretly picks
 * SPEED UP, HOLD or SLOW DOWN. When all have picked (or the round runs out) every
 * sleigh moves by its speed together. Passing ice or a snowdrift at speed 4 or 5
 * spins you out. Presents hand out one item to use in a later round.
 */

export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS = 16;
export const MIN_SPEED = 1;
export const MAX_SPEED = 5;
/** Passing a hazard at this speed or faster spins you out. */
export const SPIN_SPEED = 4;
/** How long everyone has to pick each round. */
export const ROUND_MS = 15_000;
/** After a round resolves: the sleighs slide, then the reveal shows, then the next round starts. */
export const MOVE_MS = 1_500;
export const REVEAL_MS = 2_000;
export const SHOW_MS = MOVE_MS + REVEAL_MS;
export const SNOWBALL_HIT = 2;
export const BOOST_SQUARES = 3;
export const DEFAULT_CLOCK_MINUTES = 30;
export const MIN_CLOCK_MINUTES = 5;
export const MAX_CLOCK_MINUTES = 90;
/** The mischievous elf: everything freezes this long while it picks a sleigh and shoves it. */
export const ELF_MS = 5_000;
export const ELF_SHUFFLE_MS = 2_000;
export const ELF_MAX_PER_GAME = 3;
/** The elf strikes between rounds, every 4 to 6 rounds at random. */
export const ELF_MIN_GAP = 4;
export const ELF_MAX_GAP = 6;

export class BoardError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "BoardError";
    this.status = status;
  }
}

export type Choice = "up" | "hold" | "down";
export type Item = "snowball" | "boost" | "coal";
export const ITEMS: readonly Item[] = ["snowball", "boost", "coal"];

export const ITEM_LABEL: Record<Item, string> = { snowball: "Snowball", boost: "Candy Cane Boost", coal: "Coal" };
/** The one short line under the item button. */
export const ITEM_LINE: Record<Item, string> = {
  snowball: "Hits the sleigh just ahead: -2 speed.",
  boost: "Zoom 3 squares, no spin out.",
  coal: "Drops behind you. Next sleigh spins out.",
};

export type BoardPlayer = {
  id: string;
  /** Sleigh color id (shared with the saved piece from earlier games). */
  tree: string;
  name: string;
  pos: number;
  speed: number;
  item: Item | null;
  joinedAt: number;
};

export type PieceRef = { id: string; name: string; tree: string };

export type RevealKind = "win" | "spin" | "snowball" | "boost" | "coal" | "lead" | "zoom" | "final" | "time";

/** What happened in one round, for the 2 second reveal and the slide on the big screen. */
export type RoundResult = {
  round: number;
  at: number;
  kind: RevealKind;
  title: string;
  line: string;
  /** Where each sleigh started and ended this round. */
  moves: { id: string; from: number; to: number; spun: boolean }[];
  /** Your own result, filled in per viewer. */
};

export type ElfStrike = {
  id: number;
  at: number;
  endsAt: number;
  target: PieceRef;
  from: number;
  to: number;
  delta: number;
  shuffle: string[];
  text: string;
};

export type BoardState = {
  v: 2;
  revision: number;
  phase: "lobby" | "pick" | "show" | "elf" | "won";
  players: BoardPlayer[];
  round: number;
  /** Picks for the current round, by player id. Secret: screens only see who has picked. */
  picks: Record<string, Choice>;
  /** Players using their item this round. */
  using: string[];
  roundEndsAt: number | null;
  showUntil: number | null;
  /** Coal lying on the road, at these squares. */
  coal: number[];
  result: RoundResult | null;
  /** Set once someone reaches the Pole: the next round is the last. */
  finalLap: boolean;
  winnerId: string | null;
  endReason: "pole" | "time" | null;
  clockMinutes: number;
  clockStart: number | null;
  jokeDeck: number[];
  seq: number;
  elf: ElfStrike | null;
  elfCount: number;
  elfCountdown: number | null;
  /** Who the elf already got this game. It never picks the same sleigh twice. */
  elfHit: string[];
};

export function freshBoard(): BoardState {
  return {
    v: 2,
    revision: 0,
    phase: "lobby",
    players: [],
    round: 0,
    picks: {},
    using: [],
    roundEndsAt: null,
    showUntil: null,
    coal: [],
    result: null,
    finalLap: false,
    winnerId: null,
    endReason: null,
    clockMinutes: DEFAULT_CLOCK_MINUTES,
    clockStart: null,
    jokeDeck: [],
    seq: 0,
    elf: null,
    elfCount: 0,
    elfCountdown: null,
    elfHit: [],
  };
}

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function normalizeName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(CONTROL_CHARS, "").trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

function bump(state: BoardState, patch: Partial<BoardState>): BoardState {
  return { ...state, ...patch, v: 2, revision: state.revision + 1 };
}

const ref = (p: { id: string; name: string; tree: string }): PieceRef => ({ id: p.id, name: p.name, tree: p.tree });

function findPlayer(state: BoardState, playerId: string): BoardPlayer {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new BoardError("You're not in the race. Join again.", 404);
  return player;
}

export function joinBoard(state: BoardState, input: { playerId: string; name: unknown; tree: unknown }, now: number): BoardState {
  if (state.players.some((entry) => entry.id === input.playerId)) return state;
  const name = normalizeName(input.name);
  if (!name) throw new BoardError("Type your name first.");
  if (state.players.length >= MAX_PLAYERS) throw new BoardError("The race is full.", 409);
  const lower = name.toLowerCase();
  if (state.players.some((entry) => entry.name.toLowerCase() === lower)) {
    throw new BoardError("Someone already has that name. Add a letter to make it yours.", 409);
  }
  const tree = assignTree(input.tree, state.players.map((entry) => entry.tree));
  const player: BoardPlayer = { id: input.playerId, name, tree, pos: 0, speed: MIN_SPEED, item: null, joinedAt: now };
  return bump(state, { players: [...state.players, player] });
}

export type ActOptions = { random?: () => number; now?: number };

/** Host: start the race. The clock runs from here. */
export function startRace(state: BoardState, now: number): BoardState {
  if (state.phase !== "lobby") throw new BoardError("The race already started.", 409);
  if (state.players.length === 0) throw new BoardError("Nobody has joined yet.", 409);
  return bump(state, { phase: "pick", round: 1, picks: {}, using: [], roundEndsAt: now + ROUND_MS, clockStart: now });
}

function assertRound(state: BoardState, round: unknown) {
  if (state.phase !== "pick") throw new BoardError("Hang on, the sleighs are moving.", 409);
  if (round !== undefined && round !== state.round) throw new BoardError("That round is over. Pick again.", 409);
}

/** A player picks (or changes) their speed for this round. When the last player picks, the round goes. */
export function pick(input: BoardState, playerId: string, choice: unknown, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  assertRound(state, round);
  findPlayer(state, playerId);
  if (choice !== "up" && choice !== "hold" && choice !== "down") throw new BoardError("Pick SPEED UP, HOLD or SLOW DOWN.");
  const next = bump(state, { picks: { ...state.picks, [playerId]: choice } });
  return allPicked(next) ? resolveRound(next, now, options.random ?? Math.random) : next;
}

/** A player arms (or disarms) their item for this round. */
export function armItem(input: BoardState, playerId: string, on: unknown, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  assertRound(state, round);
  const player = findPlayer(state, playerId);
  if (!player.item) throw new BoardError("You don't have an item yet. Drive through a present.", 409);
  const using = state.using.filter((id) => id !== playerId);
  if (on !== false) using.push(playerId);
  return bump(state, { using });
}

function allPicked(state: BoardState): boolean {
  return state.players.length > 0 && state.players.every((p) => state.picks[p.id] != null);
}

function applyChoice(speed: number, choice: Choice | undefined): number {
  if (choice === "up") return Math.min(MAX_SPEED, speed + 1);
  if (choice === "down") return Math.max(MIN_SPEED, speed - 1);
  return speed;
}

function nextJoke(state: BoardState, random: () => number): { joke: { q: string; a: string }; deck: number[] } {
  let deck = state.jokeDeck.length ? state.jokeDeck : shuffledJokes(random);
  const index = deck[0] ?? 0;
  deck = deck.slice(1);
  return { joke: JOKES[index] ?? JOKES[0], deck };
}

export function shuffledJokes(random: () => number): number[] {
  const order = JOKES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

const HAZARD_NAME: Record<HazardKind, string> = { ice: "the ice", drift: "a snowdrift" };

/** Everyone in front first: who is leading right now (farthest, then fastest, then who joined first). */
export function standings(players: BoardPlayer[]): BoardPlayer[] {
  return [...players].sort((a, b) => b.pos - a.pos || b.speed - a.speed || a.joinedAt - b.joinedAt);
}

/**
 * The heart of the game. Order inside a round:
 * 1. Everyone's new speed from their pick. 2. Snowballs (hit the nearest sleigh ahead: -2 speed).
 * 3. Coal is dropped where its owner starts. 4. Every sleigh drives its speed at the same time:
 * the first hazard it passes at speed 4+ spins it out there (speed back to 1); coal spins out the
 * first sleigh to reach it, at any speed. 5. Candy Cane Boosts add 3 squares, safely.
 * 6. Presents hand an item to sleighs with empty hands. 7. The Pole, the final lap and the clock.
 */
export function resolveRound(state: BoardState, now: number, random: () => number = Math.random): BoardState {
  if (state.phase !== "pick") return state;
  const byId = new Map(state.players.map((p) => [p.id, { ...p }]));
  const using = new Set(state.using.filter((id) => byId.get(id)?.item));
  const startPos = new Map(state.players.map((p) => [p.id, p.pos]));

  for (const p of byId.values()) p.speed = applyChoice(p.speed, state.picks[p.id]);

  const snowballed: string[] = [];
  const throwers: string[] = [];
  for (const id of using) {
    const p = byId.get(id)!;
    if (p.item !== "snowball") continue;
    throwers.push(p.name);
    const ahead = [...byId.values()]
      .filter((o) => o.id !== id && (startPos.get(o.id) ?? 0) > (startPos.get(id) ?? 0))
      .sort((a, b) => (startPos.get(a.id) ?? 0) - (startPos.get(b.id) ?? 0))[0];
    if (ahead) {
      ahead.speed = Math.max(MIN_SPEED, ahead.speed - SNOWBALL_HIT);
      snowballed.push(ahead.name);
    }
  }

  let coal = [...state.coal];
  const coalDroppers: string[] = [];
  for (const id of using) {
    const p = byId.get(id)!;
    if (p.item !== "coal") continue;
    const at = Math.max(1, (startPos.get(id) ?? 0) - 1);
    if (!coal.includes(at) && !hazardAt(at)) coal.push(at);
    coalDroppers.push(p.name);
  }

  // Drive. Coal goes to whoever reaches it first: fewest squares to go, then the faster sleigh.
  const plans = [...byId.values()].map((p) => {
    const from = startPos.get(p.id) ?? 0;
    let stop: number | null = null;
    let hit: "hazard" | "coal" | null = null;
    let hazardKind: HazardKind | null = null;
    for (let sq = from + 1; sq <= from + p.speed; sq += 1) {
      const kind = hazardAt(sq);
      if (kind && p.speed >= SPIN_SPEED) {
        stop = sq;
        hit = "hazard";
        hazardKind = kind;
        break;
      }
      if (coal.includes(sq)) {
        stop = sq;
        hit = "coal";
        break;
      }
    }
    return { p, from, stop, hit, hazardKind };
  });
  const coalClaims = new Map<number, (typeof plans)[number]>();
  for (const plan of plans) {
    if (plan.hit !== "coal" || plan.stop == null) continue;
    const best = coalClaims.get(plan.stop);
    const time = (plan.stop - plan.from) / plan.p.speed;
    if (!best || time < (best.stop! - best.from) / best.p.speed) coalClaims.set(plan.stop, plan);
  }
  const spun: { name: string; how: string }[] = [];
  const spunIds = new Set<string>();
  for (const plan of plans) {
    const { p, from } = plan;
    if (plan.hit === "coal" && plan.stop != null && coalClaims.get(plan.stop) !== plan) {
      // Someone else hit this coal first. Drive on, checking hazards past it.
      let stop: number | null = null;
      let kind: HazardKind | null = null;
      for (let sq = plan.stop; sq <= from + p.speed; sq += 1) {
        const h = hazardAt(sq);
        if (h && p.speed >= SPIN_SPEED) {
          stop = sq;
          kind = h;
          break;
        }
      }
      plan.stop = stop;
      plan.hit = stop != null ? "hazard" : null;
      plan.hazardKind = kind;
    }
    if (plan.stop != null) {
      p.pos = plan.stop;
      p.speed = MIN_SPEED;
      spunIds.add(p.id);
      spun.push({ name: p.name, how: plan.hit === "coal" ? "coal" : HAZARD_NAME[plan.hazardKind ?? "ice"] });
      if (plan.hit === "coal") coal = coal.filter((c) => c !== plan.stop);
    } else {
      p.pos = from + p.speed;
    }
  }

  const boosted: string[] = [];
  for (const id of using) {
    const p = byId.get(id)!;
    if (p.item !== "boost") continue;
    p.pos += BOOST_SQUARES;
    boosted.push(p.name);
  }
  for (const id of using) byId.get(id)!.item = null;

  for (const p of byId.values()) {
    if (p.item) continue;
    const from = startPos.get(p.id) ?? 0;
    for (let sq = from + 1; sq <= p.pos; sq += 1) {
      if (isPresent(sq)) {
        p.item = ITEMS[Math.min(ITEMS.length - 1, Math.floor(random() * ITEMS.length))];
        break;
      }
    }
  }

  const cap = TRACK_LENGTH + OVERSHOOT;
  for (const p of byId.values()) p.pos = Math.min(cap, p.pos);
  const players = state.players.map((p) => byId.get(p.id)!);
  const moves = players.map((p) => ({ id: p.id, from: startPos.get(p.id) ?? 0, to: p.pos, spun: spunIds.has(p.id) }));

  const oldLeader = standings(state.players)[0];
  const order = standings(players);
  const leader = order[0];
  const reachedPole = players.some((p) => p.pos >= TRACK_LENGTH);
  const clockEnd = state.clockStart != null ? state.clockStart + state.clockMinutes * 60_000 : null;
  const timeUp = clockEnd != null && now >= clockEnd;

  let deck = state.jokeDeck;
  let kind: RevealKind;
  let title: string;
  let line: string;
  let phase: BoardState["phase"] = "show";
  let finalLap = state.finalLap;
  let winnerId: string | null = null;
  let endReason: BoardState["endReason"] = null;

  if (state.finalLap || timeUp) {
    phase = "won";
    winnerId = leader.id;
    endReason = state.finalLap ? "pole" : "time";
    kind = "win";
    title = `${leader.name} WINS!`;
    line = state.finalLap ? "Farthest past the North Pole. Merry Christmas!" : "Time's up, and nobody went farther. Merry Christmas!";
  } else if (spun.length) {
    const drawn = nextJoke(state, random);
    deck = drawn.deck;
    kind = "spin";
    title = "SPIN OUT!";
    const first = spun[0];
    line = `${listNames(spun.map((s) => s.name))} hit ${spun.length === 1 ? first.how : "trouble"}. ${drawn.joke.q} ${drawn.joke.a}`;
  } else if (snowballed.length) {
    kind = "snowball";
    title = "SNOWBALLED!";
    line = `${listNames(snowballed)} took a snowball to the face. Down 2 speed.`;
  } else if (boosted.length) {
    kind = "boost";
    title = "BOOST!";
    line = `${listNames(boosted)} zoomed ahead on a candy cane.`;
  } else if (coalDroppers.length) {
    kind = "coal";
    title = "COAL DROPPED!";
    line = `${listNames(coalDroppers)} left a lump of coal on the road. Watch out!`;
  } else if (oldLeader && leader.id !== oldLeader.id) {
    kind = "lead";
    title = "NEW LEADER!";
    line = `${leader.name} takes the lead.`;
  } else {
    kind = "zoom";
    title = "WHOOSH!";
    line = `${leader.name} is still in front.`;
  }

  if (phase === "show" && reachedPole) {
    finalLap = true;
    if (kind === "zoom" || kind === "lead") {
      kind = "final";
      title = "FINAL LAP!";
      line = `${leader.name} reached the North Pole. One more round. Farthest wins!`;
    } else {
      line = `${line} FINAL LAP: one more round. Farthest wins!`;
    }
  }

  const result: RoundResult = { round: state.round, at: now, kind, title, line, moves };
  return bump(state, {
    players,
    phase,
    picks: {},
    using: [],
    roundEndsAt: null,
    showUntil: now + SHOW_MS,
    coal,
    result,
    finalLap,
    winnerId,
    endReason,
    jokeDeck: deck,
    seq: state.seq + 1,
  });
}

function elfGap(random: () => number): number {
  return ELF_MIN_GAP + Math.min(ELF_MAX_GAP - ELF_MIN_GAP, Math.floor(random() * (ELF_MAX_GAP - ELF_MIN_GAP + 1)));
}

/** After a round's show: count down and maybe let the elf shove one sleigh 1 to 3 squares. Never in the final lap. */
function maybeElf(state: BoardState, now: number, random: () => number): BoardState | null {
  if (state.finalLap || state.players.length < 2 || state.elfCount >= ELF_MAX_PER_GAME) return null;
  const countdown = (state.elfCountdown ?? elfGap(random)) - 1;
  if (countdown > 0) return { ...state, elfCountdown: countdown };
  const pool = state.players.filter((p) => !state.elfHit.includes(p.id));
  if (pool.length === 0) return { ...state, elfCountdown: elfGap(random) };
  const target = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  const size = 1 + Math.min(2, Math.floor(random() * 3));
  let forward = target.pos === 0 ? true : random() < 0.5;
  // The elf never shoves anyone onto or past the Pole.
  if (forward && target.pos + size >= TRACK_LENGTH) forward = false;
  const to = forward ? target.pos + size : Math.max(0, target.pos - size);
  const moved = Math.abs(to - target.pos);
  const text = moved === 0 ? `The elf tried to yeet ${target.name}, but tripped over its own shoes!` : `The elf yeeted ${target.name} ${forward ? "forward" : "back"} ${moved}!`;
  const others = state.players.filter((p) => p.id !== target.id).map((p) => p.id);
  const shuffle: string[] = [];
  for (let i = 0; i < Math.min(others.length, 6); i += 1) shuffle.push(others[Math.floor(random() * others.length)]);
  shuffle.push(target.id);
  const elf: ElfStrike = { id: state.seq + 1, at: now, endsAt: now + ELF_MS, target: ref(target), from: target.pos, to, delta: to - target.pos, shuffle, text };
  return {
    ...state,
    players: state.players.map((p) => (p.id === target.id ? { ...p, pos: to } : p)),
    phase: "elf",
    elf,
    elfCount: state.elfCount + 1,
    elfCountdown: elfGap(random),
    elfHit: [...state.elfHit, target.id],
    seq: state.seq + 1,
  };
}

function startNextRound(state: BoardState, now: number): BoardState {
  return { ...state, phase: "pick", round: state.round + 1, picks: {}, using: [], roundEndsAt: now + ROUND_MS, showUntil: null, elf: null };
}

export function needsTick(state: BoardState, now: number): boolean {
  if (state.phase === "pick") return state.roundEndsAt != null && now >= state.roundEndsAt;
  if (state.phase === "show") return state.showUntil != null && now >= state.showUntil;
  if (state.phase === "elf") return state.elf != null && now >= state.elf.endsAt;
  return false;
}

/** Settles any deadline that has passed. Idle players HOLD. Safe to call again and again. */
export function tick(state: BoardState, now: number, random: () => number = Math.random): BoardState {
  let current = state;
  for (let guard = 0; guard < 6 && needsTick(current, now); guard += 1) {
    if (current.phase === "pick") {
      const at = current.roundEndsAt ?? now;
      current = resolveRound(current, at, random);
    } else if (current.phase === "show") {
      const at = current.showUntil ?? now;
      const elf = maybeElf(current, at, random);
      current = elf && elf.phase === "elf" ? elf : startNextRound(elf ?? current, at);
      current = { ...current, revision: current.revision + 1 };
    } else if (current.phase === "elf") {
      current = { ...startNextRound(current, current.elf?.endsAt ?? now), revision: current.revision + 1 };
    }
  }
  return current;
}

export function setClock(state: BoardState, minutes: unknown): BoardState {
  if (state.phase !== "lobby") throw new BoardError("Set the clock before the race starts.", 409);
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) throw new BoardError("Pick how many minutes.");
  const clamped = Math.round(Math.max(MIN_CLOCK_MINUTES, Math.min(MAX_CLOCK_MINUTES, minutes)));
  return bump(state, { clockMinutes: clamped });
}

export function clockEndsAt(state: BoardState): number | null {
  return state.clockStart != null ? state.clockStart + state.clockMinutes * 60_000 : null;
}

export function removePlayer(state: BoardState, playerId: string): BoardState {
  if (!state.players.some((p) => p.id === playerId)) return state;
  const picks = { ...state.picks };
  delete picks[playerId];
  const next = bump(state, {
    players: state.players.filter((p) => p.id !== playerId),
    picks,
    using: state.using.filter((id) => id !== playerId),
  });
  return next.phase === "pick" && allPicked(next) ? resolveRound(next, Date.now()) : next;
}

/** Same players, back to the start line, waiting for the host to start. */
export function restart(state: BoardState): BoardState {
  const fresh = freshBoard();
  return {
    ...fresh,
    revision: state.revision + 1,
    clockMinutes: state.clockMinutes,
    players: state.players.map((p) => ({ ...p, pos: 0, speed: MIN_SPEED, item: null })),
  };
}

export function clearBoard(state: BoardState): BoardState {
  return { ...freshBoard(), revision: state.revision + 1 };
}

export type HostAction =
  | { action: "start" }
  | { action: "go" }
  | { action: "remove"; playerId: string }
  | { action: "clock"; minutes: number }
  | { action: "restart" }
  | { action: "clear" };

export function parseHostAction(body: Record<string, unknown>): HostAction {
  switch (body.action) {
    case "start":
    case "go":
    case "restart":
    case "clear":
      return { action: body.action };
    case "remove":
      if (typeof body.playerId !== "string") throw new BoardError("Pick a player to remove.");
      return { action: "remove", playerId: body.playerId };
    case "clock":
      if (typeof body.minutes !== "number") throw new BoardError("Pick how many minutes.");
      return { action: "clock", minutes: body.minutes };
    default:
      throw new BoardError("Unknown host action.");
  }
}

export function applyHost(state: BoardState, action: HostAction, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  switch (action.action) {
    case "start":
      return startRace(state, now);
    case "go":
      // Don't wait for stragglers: everyone who hasn't picked holds.
      if (state.phase !== "pick") throw new BoardError("There is no round to end right now.", 409);
      return resolveRound(state, now, options.random);
    case "remove":
      return removePlayer(state, action.playerId);
    case "clock":
      return setClock(state, action.minutes);
    case "restart":
      return restart(state);
    case "clear":
      return clearBoard(state);
  }
}

export function isBoardState(value: unknown): value is BoardState {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<BoardState>;
  return (
    r.v === 2 &&
    typeof r.revision === "number" &&
    typeof r.phase === "string" &&
    Array.isArray(r.players) &&
    typeof r.round === "number" &&
    !!r.picks &&
    typeof r.picks === "object" &&
    Array.isArray(r.using) &&
    Array.isArray(r.coal) &&
    typeof r.clockMinutes === "number"
  );
}

/** Anything that isn't a Sleigh Kart state (an empty key, or the old board game) starts fresh. */
export function loadBoard(raw: unknown): BoardState {
  const value = typeof raw === "string" ? safeParse(raw) : raw;
  return isBoardState(value) ? { ...freshBoard(), ...value } : freshBoard();
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export type PlayerView = PieceRef & { pos: number; speed: number; picked: boolean; hasItem: boolean };

export type BoardView = {
  revision: number;
  now: number;
  phase: BoardState["phase"];
  round: number;
  roundEndsAt: number | null;
  showUntil: number | null;
  players: PlayerView[];
  coal: number[];
  result: RoundResult | null;
  finalLap: boolean;
  winnerId: string | null;
  endReason: BoardState["endReason"];
  clockMinutes: number;
  clockEndsAt: number | null;
  elf: ElfStrike | null;
  takenTrees: string[];
  /** Only for the player asking. */
  you: { id: string; pick: Choice | null; item: Item | null; using: boolean; rank: number } | null;
  track: { length: number; hazards: typeof HAZARDS; presents: typeof PRESENTS };
};

export function boardView(state: BoardState, youId: string | null, now = Date.now()): BoardView {
  const order = standings(state.players);
  const me = youId ? state.players.find((p) => p.id === youId) ?? null : null;
  return {
    revision: state.revision,
    now,
    phase: state.phase,
    round: state.round,
    roundEndsAt: state.roundEndsAt,
    showUntil: state.showUntil,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      tree: p.tree,
      pos: p.pos,
      speed: p.speed,
      picked: state.picks[p.id] != null,
      hasItem: p.item != null,
    })),
    coal: state.coal,
    result: state.result,
    finalLap: state.finalLap,
    winnerId: state.winnerId,
    endReason: state.endReason,
    clockMinutes: state.clockMinutes,
    clockEndsAt: clockEndsAt(state),
    elf: state.phase === "elf" ? state.elf : null,
    takenTrees: state.players.map((p) => p.tree),
    you: me
      ? {
          id: me.id,
          pick: state.picks[me.id] ?? null,
          item: me.item,
          using: state.using.includes(me.id),
          rank: order.findIndex((p) => p.id === me.id) + 1,
        }
      : null,
    track: { length: TRACK_LENGTH, hazards: HAZARDS, presents: PRESENTS },
  };
}

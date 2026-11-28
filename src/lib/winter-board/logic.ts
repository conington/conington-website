import { hazardAt, HAZARDS, isPresent, JOKES, LANE_COUNT, OVERSHOOT, PRESENTS, TRACK_LENGTH, type HazardKind, type Lane } from "./board";
import { assignTree } from "./trees";

/**
 * Sleigh Kart: everyone drives at once. Each round every player secretly picks
 * SPEED UP, HOLD or SLOW DOWN. When all have picked (or the round runs out) every
 * sleigh moves by its speed together. Passing ice or a snowdrift at speed 4 or 5
 * spins you out, but only in the hazard's lane: players steer between 3 lanes any time
 * during the round. Presents hand out one item. A snowball is aimed at one sleigh, and
 * its target gets 3 seconds to DUCK. When the elf shows up, everyone votes who it shoves.
 */

export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS = 16;
export const MIN_SPEED = 1;
export const MAX_SPEED = 5;
/** Passing a hazard at this speed or faster spins you out. */
export const SPIN_SPEED = 4;
/** How long everyone has to pick each round. */
export const ROUND_MS = 18_000;
/** After a round resolves: the sleighs slide, then the reveal shows, then the next round starts. */
export const MOVE_MS = 1_000;
export const REVEAL_MS = 2_000;
export const SHOW_MS = MOVE_MS + REVEAL_MS;
export const SNOWBALL_HIT = 2;
/** Once everyone who is here has picked, the round ends right away (a snowball in the air still lands first). */
export const ALL_PICKED_GRACE_MS = 0;
/** A snowball flies this long; its target can DUCK until it lands. */
export const DUCK_MS = 3_000;
/** How long the big hit (or dodge) shows on the host screen after it lands. */
export const THROW_SHOW_MS = 2_500;
/** A round never ends until a snowball has landed and its HIT or DUCKED has had this long on the host. */
export const THROW_HOLD_MS = 1_500;
export const BOOST_SQUARES = 3;
export const DEFAULT_CLOCK_MINUTES = 30;
export const MIN_CLOCK_MINUTES = 5;
export const MAX_CLOCK_MINUTES = 90;
/** The mischievous elf: everyone gets 5 seconds to vote a sleigh, then the elf shoves it back. */
export const ELF_VOTE_MS = 5_000;
export const ELF_SHOVE_MS = 3_000;
export const ELF_MS = ELF_VOTE_MS + ELF_SHOVE_MS;
export const ELF_MAX_PER_GAME = 3;
/** A vote clicked in the last instant still counts: the count waits this long past the vote's end for it to arrive. */
export const LATE_VOTE_MS = 800;
/** The elf strikes between rounds, every 4 to 6 rounds at random. */
export const ELF_MIN_GAP = 4;
export const ELF_MAX_GAP = 6;

export class BoardError extends Error {
  readonly status: number;
  /** "round": the round this click was for is over (the screen fetches the board and sends it again). */
  readonly code?: "round";
  constructor(message: string, status = 400, code?: "round") {
    super(message);
    this.name = "BoardError";
    this.status = status;
    this.code = code;
  }
}

export type Choice = "up" | "hold" | "down";
export type Item = "snowball" | "boost" | "coal";
export const ITEMS: readonly Item[] = ["snowball", "boost", "coal"];

export const ITEM_LABEL: Record<Item, string> = { snowball: "Snowball", boost: "Candy Cane Boost", coal: "Coal" };
/** The one short line under the item button. */
export const ITEM_LINE: Record<Item, string> = {
  snowball: "Click, then pick a sleigh: -2 speed.",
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
  lane: Lane;
  item: Item | null;
  joinedAt: number;
};

/** A snowball in the air (or just landed). The target can DUCK until `until`. */
export type Throw = {
  id: number;
  at: number;
  until: number;
  from: PieceRef;
  to: PieceRef;
  ducked: boolean;
  settled: boolean;
};

export type Coal = { at: number; lane: Lane };

export type PieceRef = { id: string; name: string; tree: string };

export type RevealKind = "win" | "spin" | "snowball" | "boost" | "coal" | "lead" | "zoom" | "final" | "time" | "hit";

/** What happened in one round, for the 2 second reveal and the slide on the big screen. */
export type RoundResult = {
  round: number;
  at: number;
  kind: RevealKind;
  title: string;
  line: string;
  /** Where each sleigh started and ended this round. */
  moves: { id: string; from: number; to: number; spun: boolean; boosted?: true }[];
  /** Your own result, filled in per viewer. */
};

/** The elf: a 5 second vote (who gets shoved), then the shove. `target` is set once the vote closes. */
export type ElfStrike = {
  id: number;
  at: number;
  voteEndsAt: number;
  endsAt: number;
  /** Voter id to the sleigh they picked. */
  votes: Record<string, string>;
  /** Sleighs the elf may still shove (it never shoves the same sleigh twice in a game). */
  eligible: string[];
  target: PieceRef | null;
  from: number;
  to: number;
  delta: number;
  text: string;
};

export type BoardState = {
  v: 3;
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
  /** Coal lying on the road. */
  coal: Coal[];
  /** Snowballs thrown this round. */
  throws: Throw[];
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
  /** Which room this is. Reset room starts a new one, so old screens never rejoin it on their own. */
  epoch: number;
  /** Who did anything (pick, steer, item, snowball, duck, vote) this round. */
  active: string[];
  /** Rounds in a row each player did nothing. Two or more and they are idle: they HOLD and the round doesn't wait for them. */
  missed: Record<string, number>;
};

/** After this many rounds in a row with no click, a player is idle: they HOLD and nobody waits for them. */
export const IDLE_AFTER_ROUNDS = 2;

export function isIdle(state: Pick<BoardState, "missed">, playerId: string): boolean {
  return (state.missed?.[playerId] ?? 0) >= IDLE_AFTER_ROUNDS;
}

/** Marks a player as here this round (and not idle any more). */
function seen(state: BoardState, playerId: string): BoardState {
  const active = state.active.includes(playerId) ? state.active : [...state.active, playerId];
  const missed = state.missed[playerId] ? { ...state.missed, [playerId]: 0 } : state.missed;
  return active === state.active && missed === state.missed ? state : { ...state, active, missed };
}

export function freshBoard(): BoardState {
  return {
    v: 3,
    revision: 0,
    phase: "lobby",
    players: [],
    round: 0,
    picks: {},
    using: [],
    roundEndsAt: null,
    showUntil: null,
    coal: [],
    throws: [],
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
    epoch: 0,
    active: [],
    missed: {},
  };
}

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function normalizeName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(CONTROL_CHARS, "").trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

function bump(state: BoardState, patch: Partial<BoardState>): BoardState {
  return { ...state, ...patch, v: 3, revision: state.revision + 1 };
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
  // Spread the starting grid over the lanes: middle, left, right, middle, ...
  const lane = ([1, 0, 2] as const)[state.players.length % LANE_COUNT];
  const player: BoardPlayer = { id: input.playerId, name, tree, pos: 0, speed: MIN_SPEED, lane, item: null, joinedAt: now };
  return bump(state, { players: [...state.players, player] });
}

export type ActOptions = { random?: () => number; now?: number };

/** Host: start the race. The clock runs from here. */
export function startRace(state: BoardState, now: number): BoardState {
  if (state.phase !== "lobby") throw new BoardError("The race already started.", 409);
  if (state.players.length === 0) throw new BoardError("Nobody has joined yet.", 409);
  return bump(state, { phase: "pick", round: 1, picks: {}, using: [], throws: [], roundEndsAt: now + ROUND_MS, clockStart: now });
}

function assertRound(state: BoardState, round: unknown) {
  if (state.phase !== "pick") throw new BoardError("Hang on, the sleighs are moving.", 409, "round");
  if (round !== undefined && round !== state.round) throw new BoardError("That round is over. Pick again.", 409, "round");
}

/** A player picks (or changes) their speed for this round. When the last player picks, the round goes. */
export function pick(input: BoardState, playerId: string, choice: unknown, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  assertRound(state, round);
  findPlayer(state, playerId);
  if (choice !== "up" && choice !== "hold" && choice !== "down") throw new BoardError("Pick SPEED UP, HOLD or SLOW DOWN.");
  const next = bump(seen(state, playerId), { picks: { ...state.picks, [playerId]: choice } });
  return allPicked(next) ? withGrace(next, now) : next;
}

/** Everyone has picked: end the round soon, leaving a moment to steer. */
function withGrace(state: BoardState, now: number): BoardState {
  // Never cut short a snowball in the air: it still lands and shows its HIT or DUCKED first.
  const hold = Math.max(0, ...state.throws.map((t) => t.until + THROW_HOLD_MS));
  const soon = Math.max(now + ALL_PICKED_GRACE_MS, hold);
  return state.roundEndsAt != null && state.roundEndsAt <= soon ? state : { ...state, roundEndsAt: soon };
}

/** A player moves one lane left (-1) or right (+1), or straight to a lane. Any time during the round. */
export function steer(input: BoardState, playerId: string, move: { dir?: unknown; lane?: unknown }, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  assertRound(state, round);
  const player = findPlayer(state, playerId);
  let lane: number;
  if (move.lane === 0 || move.lane === 1 || move.lane === 2) lane = move.lane;
  else if (move.dir === -1 || move.dir === 1) lane = player.lane + move.dir;
  else throw new BoardError("Steer left or right.");
  const clamped = Math.max(0, Math.min(LANE_COUNT - 1, lane)) as Lane;
  if (clamped === player.lane) return seen(state, playerId);
  return bump(seen(state, playerId), { players: state.players.map((p) => (p.id === playerId ? { ...p, lane: clamped } : p)) });
}

/** A player throws their snowball at one sleigh. It lands in 2 seconds unless the target DUCKs. */
export function throwSnowball(input: BoardState, playerId: string, targetId: unknown, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  assertRound(state, round);
  const player = findPlayer(state, playerId);
  if (player.item !== "snowball") throw new BoardError("You don't have a snowball.", 409);
  if (typeof targetId !== "string" || targetId === playerId) throw new BoardError("Pick a sleigh to hit.");
  const target = state.players.find((p) => p.id === targetId);
  if (!target) throw new BoardError("That sleigh left the race.", 404);
  const shot: Throw = { id: state.seq + 1, at: now, until: now + DUCK_MS, from: ref(player), to: ref(target), ducked: false, settled: false };
  // The round never ends with a snowball still in the air.
  const roundEndsAt = Math.max(state.roundEndsAt ?? now, shot.until + THROW_HOLD_MS);
  return bump(seen(state, playerId), {
    players: state.players.map((p) => (p.id === playerId ? { ...p, item: null } : p)),
    using: state.using.filter((id) => id !== playerId),
    throws: [...state.throws, shot],
    roundEndsAt,
    seq: state.seq + 1,
  });
}

/** The target clicks DUCK! in time: the snowball misses. */
export function duck(input: BoardState, playerId: string, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  const incoming = state.throws.find((t) => t.to.id === playerId && !t.settled && !t.ducked && now < t.until);
  if (!incoming) throw new BoardError("Too late, or nothing to duck.", 409);
  return bump(seen(state, playerId), { throws: state.throws.map((t) => (t.id === incoming.id ? { ...t, ducked: true } : t)) });
}

/** Lands every snowball whose 2 seconds are up: -2 speed unless the target ducked. */
function settleThrows(state: BoardState, now: number): BoardState {
  if (!state.throws.some((t) => !t.settled && t.until <= now)) return state;
  let players = state.players;
  const throws = state.throws.map((t) => {
    if (t.settled || t.until > now) return t;
    if (!t.ducked) players = players.map((p) => (p.id === t.to.id ? { ...p, speed: Math.max(MIN_SPEED, p.speed - SNOWBALL_HIT) } : p));
    return { ...t, settled: true };
  });
  return { ...state, players, throws, revision: state.revision + 1 };
}

/** During the elf's vote: a player picks the sleigh they want shoved (they can change it). */
export function voteElf(input: BoardState, playerId: string, targetId: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  findPlayer(state, playerId);
  const elf = state.elf;
  if (state.phase !== "elf" || !elf || elf.target || now >= elf.voteEndsAt + LATE_VOTE_MS) throw new BoardError("The vote is over.", 409);
  if (typeof targetId !== "string" || !elf.eligible.includes(targetId)) throw new BoardError("Pick a sleigh the elf can shove.");
  return bump(seen(state, playerId), { elf: { ...elf, votes: { ...elf.votes, [playerId]: targetId } } });
}

/** A player arms (or disarms) their item for this round. */
export function armItem(input: BoardState, playerId: string, on: unknown, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  assertRound(state, round);
  const player = findPlayer(state, playerId);
  if (!player.item) throw new BoardError("You don't have an item yet. Drive through a present.", 409);
  if (player.item === "snowball") throw new BoardError("Aim your snowball at a sleigh.", 409);
  // Arm only: a second click never switches it back off.
  if (on === false || state.using.includes(playerId)) return seen(state, playerId);
  return bump(seen(state, playerId), { using: [...state.using, playerId] });
}

/** Everyone who is here has picked. Idle players (no click for 2 rounds) aren't waited for. */
export function allPicked(state: BoardState): boolean {
  const here = state.players.filter((p) => !isIdle(state, p.id) || state.picks[p.id] != null);
  return here.length > 0 && here.every((p) => state.picks[p.id] != null);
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
 * 1. Any snowball still in the air lands. 2. Everyone's new speed from their pick.
 * 3. Coal is dropped where its owner starts, in their lane. 4. Every sleigh drives its speed at the
 * same time in its lane: the first hazard in that lane it passes at speed 4+ spins it out there
 * (speed back to 1); coal in its lane spins out the first sleigh to reach it, at any speed.
 * 5. Candy Cane Boosts add 3 squares, safely. 6. Presents in your lane hand an item to empty hands.
 * 7. The Pole, the final lap and the clock.
 */
export function resolveRound(input: BoardState, now: number, random: () => number = Math.random): BoardState {
  if (input.phase !== "pick") return input;
  const state = settleThrows(input, Number.POSITIVE_INFINITY);
  const byId = new Map(state.players.map((p) => [p.id, { ...p }]));
  const using = new Set(state.using.filter((id) => byId.get(id)?.item && byId.get(id)?.item !== "snowball"));
  const startPos = new Map(state.players.map((p) => [p.id, p.pos]));

  for (const p of byId.values()) p.speed = applyChoice(p.speed, state.picks[p.id]);

  let coal = [...state.coal];
  const coalDroppers: string[] = [];
  for (const id of using) {
    const p = byId.get(id)!;
    if (p.item !== "coal") continue;
    const at = Math.max(1, (startPos.get(id) ?? 0) - 1);
    if (!coal.some((c) => c.at === at && c.lane === p.lane) && !hazardAt(at, p.lane)) coal.push({ at, lane: p.lane });
    coalDroppers.push(p.name);
  }
  const coalAt = (sq: number, lane: Lane) => coal.some((c) => c.at === sq && c.lane === lane);

  // Drive. Coal goes to whoever reaches it first: fewest squares to go, then the faster sleigh.
  const plans = [...byId.values()].map((p) => {
    const from = startPos.get(p.id) ?? 0;
    let stop: number | null = null;
    let hit: "hazard" | "coal" | null = null;
    let hazardKind: HazardKind | null = null;
    for (let sq = from + 1; sq <= from + p.speed; sq += 1) {
      const kind = hazardAt(sq, p.lane);
      if (kind && p.speed >= SPIN_SPEED) {
        stop = sq;
        hit = "hazard";
        hazardKind = kind;
        break;
      }
      if (coalAt(sq, p.lane)) {
        stop = sq;
        hit = "coal";
        break;
      }
    }
    return { p, from, stop, hit, hazardKind };
  });
  const coalClaims = new Map<string, (typeof plans)[number]>();
  const key = (sq: number, lane: Lane) => `${sq}:${lane}`;
  for (const plan of plans) {
    if (plan.hit !== "coal" || plan.stop == null) continue;
    const k = key(plan.stop, plan.p.lane);
    const best = coalClaims.get(k);
    const time = (plan.stop - plan.from) / plan.p.speed;
    if (!best || time < (best.stop! - best.from) / best.p.speed) coalClaims.set(k, plan);
  }
  const spun: { name: string; how: string }[] = [];
  const spunIds = new Set<string>();
  for (const plan of plans) {
    const { p, from } = plan;
    if (plan.hit === "coal" && plan.stop != null && coalClaims.get(key(plan.stop, p.lane)) !== plan) {
      // Someone else hit this coal first. Drive on, checking hazards past it.
      let stop: number | null = null;
      let kind: HazardKind | null = null;
      for (let sq = plan.stop; sq <= from + p.speed; sq += 1) {
        const h = hazardAt(sq, p.lane);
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
      if (plan.hit === "coal") coal = coal.filter((c) => !(c.at === plan.stop && c.lane === p.lane));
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
      if (isPresent(sq, p.lane)) {
        p.item = ITEMS[Math.min(ITEMS.length - 1, Math.floor(random() * ITEMS.length))];
        break;
      }
    }
  }

  const cap = TRACK_LENGTH + OVERSHOOT;
  for (const p of byId.values()) p.pos = Math.min(cap, p.pos);
  const players = state.players.map((p) => byId.get(p.id)!);
  const boostedIds = new Set([...using].filter((id) => state.players.find((p) => p.id === id)?.item === "boost"));
  const moves = players.map((p) => ({ id: p.id, from: startPos.get(p.id) ?? 0, to: p.pos, spun: spunIds.has(p.id), ...(boostedIds.has(p.id) ? { boosted: true as const } : {}) }));
  // Snowballs that hit this round (thrown since the last round's reveal).
  const since = state.result?.at ?? -Infinity;
  const hitThisRound = state.throws.filter((t) => t.at > since && !t.ducked);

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
    line = state.finalLap ? "Farthest past the North Pole. Merry Christmas!" : `Time's up, and ${leader.name} made it the farthest. Merry Christmas!`;
  } else if (spun.length) {
    const drawn = nextJoke(state, random);
    deck = drawn.deck;
    kind = "spin";
    title = "SPIN OUT!";
    const first = spun[0];
    // Three lines on the card: what happened, the joke's setup, the punchline.
    line = `${listNames(spun.map((s) => s.name))} hit ${spun.length === 1 ? first.how : "trouble"}.\n${drawn.joke.q}\n${drawn.joke.a}`;
  } else if (boosted.length) {
    kind = "boost";
    title = "BOOST!";
    line = `${listNames(boosted)} zoomed ahead on a candy cane.`;
  } else if (hitThisRound.length) {
    const t = hitThisRound[hitThisRound.length - 1];
    kind = "hit";
    title = `${t.to.name.toUpperCase()} GOT SNOWBALLED!`;
    line = `${t.from.name} hit ${t.to.name}. Minus 2 speed!`;
  } else if (coalDroppers.length) {
    kind = "coal";
    title = "COAL DROPPED!";
    line = `${listNames(coalDroppers)} left a lump of coal on the road. Watch out!`;
  } else if (oldLeader && leader.id !== oldLeader.id) {
    kind = "lead";
    title = "NEW LEADER!";
    line = `${leader.name} takes the lead.`;
  } else {
    // Nothing big happened: the biggest mover gets the moment.
    const best = [...moves].sort((a, b) => b.to - b.from - (a.to - a.from) || (order.findIndex((p) => p.id === a.id) - order.findIndex((p) => p.id === b.id)))[0];
    const mover = players.find((p) => p.id === best?.id) ?? leader;
    const gained = best ? best.to - best.from : 0;
    kind = "zoom";
    title = `${mover.name.toUpperCase()} ZOOMS!`;
    line = mover.id === leader.id ? `Up ${gained} ${gained === 1 ? "space" : "spaces"} and still in front.` : `Up ${gained} ${gained === 1 ? "space" : "spaces"}. ${leader.name} still leads.`;
  }

  if (phase === "show" && reachedPole) {
    finalLap = true;
    if (kind === "zoom" || kind === "lead") {
      kind = "final";
      title = "FINAL LAP!";
      line = `${leader.name} reached the North Pole. One more round. Farthest wins!`;
    } else {
      line = `${line}\nFINAL LAP: one more round. Farthest wins!`;
    }
  }

  const result: RoundResult = { round: state.round, at: now, kind, title, line, moves };
  const missed: Record<string, number> = {};
  for (const p of players) missed[p.id] = state.active.includes(p.id) || state.picks[p.id] != null ? 0 : (state.missed[p.id] ?? 0) + 1;
  return bump(state, {
    players,
    phase,
    picks: {},
    using: [],
    active: [],
    missed,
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

/** After a round's show: count down and maybe call the elf, which opens a 5 second vote. Never in the final lap. */
function maybeElf(state: BoardState, now: number, random: () => number): BoardState | null {
  if (state.finalLap || state.players.length < 2 || state.elfCount >= ELF_MAX_PER_GAME) return null;
  const countdown = (state.elfCountdown ?? elfGap(random)) - 1;
  if (countdown > 0) return { ...state, elfCountdown: countdown };
  const eligible = state.players.filter((p) => !state.elfHit.includes(p.id)).map((p) => p.id);
  if (eligible.length === 0) return { ...state, elfCountdown: elfGap(random) };
  const elf: ElfStrike = {
    id: state.seq + 1,
    at: now,
    voteEndsAt: now + ELF_VOTE_MS,
    endsAt: now + ELF_MS,
    votes: {},
    eligible,
    target: null,
    from: 0,
    to: 0,
    delta: 0,
    text: "",
  };
  return { ...state, phase: "elf", elf, elfCount: state.elfCount + 1, elfCountdown: elfGap(random), seq: state.seq + 1 };
}

/** Counts the elf votes: most votes gets shoved back 1 to 3 squares. A tie, or no votes at all, is picked at random. */
export function tallyElf(state: BoardState, random: () => number = Math.random): BoardState {
  const elf = state.elf;
  if (state.phase !== "elf" || !elf || elf.target) return state;
  const alive = elf.eligible.filter((id) => state.players.some((p) => p.id === id));
  const counts = new Map<string, number>();
  for (const [voter, target] of Object.entries(elf.votes)) {
    if (state.players.some((p) => p.id === voter) && alive.includes(target)) counts.set(target, (counts.get(target) ?? 0) + 1);
  }
  const top = Math.max(0, ...counts.values());
  const pool = top > 0 ? alive.filter((id) => counts.get(id) === top) : alive;
  if (pool.length === 0) return { ...state, elf: { ...elf, endsAt: elf.voteEndsAt } };
  const targetId = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  const target = state.players.find((p) => p.id === targetId)!;
  const size = 1 + Math.min(2, Math.floor(random() * 3));
  const to = Math.max(0, target.pos - size);
  const moved = target.pos - to;
  const votes = counts.get(targetId) ?? 0;
  const why = votes > 0 ? `${votes} ${votes === 1 ? "vote" : "votes"}` : "nobody voted, so the elf picked";
  const text =
    moved === 0
      ? `The elf tried to shove ${target.name} (${why}), but tripped over its own shoes!`
      : `The elf shoved ${target.name} back ${moved} ${moved === 1 ? "space" : "spaces"}! (${why})`;
  return {
    ...state,
    players: state.players.map((p) => (p.id === targetId ? { ...p, pos: to } : p)),
    elf: { ...elf, target: ref(target), from: target.pos, to, delta: to - target.pos, text, endsAt: elf.voteEndsAt + ELF_SHOVE_MS },
    elfHit: [...state.elfHit, targetId],
    revision: state.revision + 1,
  };
}

function startNextRound(state: BoardState, now: number): BoardState {
  // Keep a just-landed snowball around long enough for the host screen to show it.
  const throws = state.throws.filter((t) => t.until + THROW_SHOW_MS > now);
  return { ...state, phase: "pick", round: state.round + 1, picks: {}, using: [], active: [], throws, roundEndsAt: now + ROUND_MS, showUntil: null, elf: null };
}

export function needsTick(state: BoardState, now: number): boolean {
  if (state.phase === "pick") return (state.roundEndsAt != null && now >= state.roundEndsAt) || state.throws.some((t) => !t.settled && t.until <= now);
  if (state.phase === "show") return state.showUntil != null && now >= state.showUntil;
  if (state.phase === "elf") return state.elf != null && now >= (state.elf.target ? state.elf.endsAt : state.elf.voteEndsAt + LATE_VOTE_MS);
  return false;
}

/** Settles any deadline that has passed. Idle players HOLD. Safe to call again and again. */
export function tick(state: BoardState, now: number, random: () => number = Math.random): BoardState {
  let current = state;
  for (let guard = 0; guard < 8 && needsTick(current, now); guard += 1) {
    if (current.phase === "pick") {
      current = settleThrows(current, now);
      if (current.roundEndsAt != null && now >= current.roundEndsAt) current = resolveRound(current, current.roundEndsAt, random);
    } else if (current.phase === "show") {
      const at = current.showUntil ?? now;
      const elf = maybeElf(current, at, random);
      current = elf && elf.phase === "elf" ? elf : startNextRound(elf ?? current, at);
      current = { ...current, revision: current.revision + 1 };
    } else if (current.phase === "elf") {
      if (current.elf && !current.elf.target && current.elf.endsAt > current.elf.voteEndsAt) current = tallyElf(current, random);
      else current = { ...startNextRound(current, current.elf?.endsAt ?? now), revision: current.revision + 1 };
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

export function removePlayer(state: BoardState, playerId: string, now = Date.now()): BoardState {
  if (!state.players.some((p) => p.id === playerId)) return state;
  const picks = { ...state.picks };
  delete picks[playerId];
  const missed = { ...state.missed };
  delete missed[playerId];
  const next = bump(state, {
    players: state.players.filter((p) => p.id !== playerId),
    picks,
    missed,
    active: state.active.filter((id) => id !== playerId),
    using: state.using.filter((id) => id !== playerId),
  });
  return next.phase === "pick" && allPicked(next) ? withGrace(next, now) : next;
}

/** Same players, back to the start line, waiting for the host to start. */
export function restart(state: BoardState): BoardState {
  const fresh = freshBoard();
  return {
    ...fresh,
    revision: state.revision + 1,
    clockMinutes: state.clockMinutes,
    epoch: state.epoch,
    players: state.players.map((p, i) => ({ ...p, pos: 0, speed: MIN_SPEED, lane: ([1, 0, 2] as const)[i % LANE_COUNT], item: null })),
  };
}

/** Reset room: nobody left, and a new room number so old screens don't rejoin on their own. */
export function clearBoard(state: BoardState, now = Date.now()): BoardState {
  return { ...freshBoard(), revision: state.revision + 1, epoch: Math.max(now, (state.epoch ?? 0) + 1) };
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
      {
        // A snowball in the air still gets its 2 seconds to land (or be ducked), and its HIT or
        // DUCKED gets a moment on the host before the round's reveal covers it.
        const last = Math.max(0, ...state.throws.map((t) => t.until + THROW_HOLD_MS));
        if (last > now) return bump(state, { roundEndsAt: last });
      }
      return resolveRound(state, now, options.random);
    case "remove":
      return removePlayer(state, action.playerId, now);
    case "clock":
      return setClock(state, action.minutes);
    case "restart":
      return restart(state);
    case "clear":
      return clearBoard(state, now);
  }
}

export function isBoardState(value: unknown): value is BoardState {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<BoardState>;
  return (
    r.v === 3 &&
    typeof r.revision === "number" &&
    typeof r.phase === "string" &&
    Array.isArray(r.players) &&
    typeof r.round === "number" &&
    !!r.picks &&
    typeof r.picks === "object" &&
    Array.isArray(r.using) &&
    Array.isArray(r.coal) &&
    Array.isArray(r.throws) &&
    typeof r.clockMinutes === "number"
  );
}

/** Anything that isn't a Sleigh Kart state (an empty key, or the old board game) starts fresh. */
export function loadBoard(raw: unknown, now = Date.now()): BoardState {
  const value = typeof raw === "string" ? safeParse(raw) : raw;
  if (isBoardState(value)) return { ...freshBoard(), ...value };
  // A lost or unreadable board never goes back to revision 0: open screens only accept newer
  // revisions, so a fresh board starts from the clock (and as a new room).
  const old = value && typeof value === "object" ? (value as { revision?: unknown; epoch?: unknown }) : {};
  const after = Math.max(now, typeof old.revision === "number" ? old.revision + 1 : 0);
  return { ...freshBoard(), revision: after, epoch: Math.max(now, typeof old.epoch === "number" ? old.epoch + 1 : 0) };
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export type PlayerView = PieceRef & { pos: number; speed: number; lane: Lane; picked: boolean; hasItem: boolean; idle: boolean };

export type BoardView = {
  revision: number;
  epoch: number;
  now: number;
  phase: BoardState["phase"];
  round: number;
  roundEndsAt: number | null;
  showUntil: number | null;
  players: PlayerView[];
  coal: Coal[];
  /** Snowballs in the air, plus ones that landed in the last few seconds. */
  throws: Throw[];
  result: RoundResult | null;
  finalLap: boolean;
  winnerId: string | null;
  endReason: BoardState["endReason"];
  clockMinutes: number;
  clockEndsAt: number | null;
  elf: ElfStrike | null;
  takenTrees: string[];
  /** Only for the player asking. */
  you: { id: string; pick: Choice | null; item: Item | null; using: boolean; rank: number; lane: Lane; vote: string | null } | null;
  track: { length: number; hazards: typeof HAZARDS; presents: typeof PRESENTS };
};

export function boardView(state: BoardState, youId: string | null, now = Date.now()): BoardView {
  const order = standings(state.players);
  const me = youId ? state.players.find((p) => p.id === youId) ?? null : null;
  return {
    revision: state.revision,
    epoch: state.epoch ?? 0,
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
      lane: p.lane,
      picked: state.picks[p.id] != null,
      hasItem: p.item != null,
      idle: isIdle(state, p.id),
    })),
    coal: state.coal,
    throws: state.throws.filter((t) => !t.settled || t.until + THROW_SHOW_MS > now),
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
          lane: me.lane,
          vote: state.phase === "elf" ? state.elf?.votes[me.id] ?? null : null,
        }
      : null,
    track: { length: TRACK_LENGTH, hazards: HAZARDS, presents: PRESENTS },
  };
}

import { FORKS, hazardAt, HAZARDS, isPresent, JOKES, LANE_COUNT, OVERSHOOT, PRESENTS, SHORTCUT_BONUS, SHORTCUT_RISK, TRACK_LENGTH, type HazardKind, type Lane, type Present } from "./board";
import { assignTree } from "./trees";

/**
 * Sleigh Kart: everyone drives at once. Each round every player secretly picks
 * SPEED UP, HOLD or SLOW DOWN. When all have picked (or the round runs out) every
 * sleigh moves by its speed together. Passing ice or a snowdrift at speed 5 (or, sometimes, at speed 4)
 * spins you out, but only in the hazard's lane: players steer between 3 lanes any time
 * during the round. Presents hand out one item. A snowball is aimed at one sleigh, and
 * its target gets 3 seconds to DUCK. When the elf shows up, everyone votes who it shoves.
 */

export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS = 16;
export const MIN_SPEED = 1;
export const MAX_SPEED = 5;
/** Passing a hazard at this speed or faster spins you out. */
export const SPIN_SPEED = 5;
/** At this speed a hazard might spin you out (a roll below SPIN_CHANCE); at SPIN_SPEED it always does. */
export const SPIN_CHANCE_AT = 4;
export const SPIN_CHANCE = 0.2;
/** True if this drive (speed this round) hits a hazard hard enough to spin out. */
export function wouldSpin(drive: number, random: () => number): boolean {
  if (drive >= SPIN_SPEED) return true;
  return drive >= SPIN_CHANCE_AT && random() < SPIN_CHANCE;
}
/** How long everyone has to pick each round. */
export const ROUND_MS = 18_000;
/** After a round resolves: the sleighs slide, then the reveal shows, then the next round starts. */
export const MOVE_MS = 1_000;
export const REVEAL_MS = 2_000;
/** Move animation plus one 2 second card. Extra cards (yeti + RAMMED in one round, and so on) each add another REVEAL_MS. */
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
/** How long a test-mode drop (SHIELD, etc.) stays up on the host and player screens. */
export const NOTICE_MS = 2_500;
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
export type Item = "snowball" | "boost" | "coal" | "swap" | "freeze" | "shield";
export const ITEMS: readonly Item[] = ["snowball", "boost", "coal", "swap", "freeze", "shield"];

export const ITEM_LABEL: Record<Item, string> = { snowball: "Snowball", boost: "Candy Cane Boost", coal: "Coal", swap: "Swap", freeze: "Freeze the Leader", shield: "Shield" };
/** The one short line under the item button. */
export const ITEM_LINE: Record<Item, string> = {
  snowball: "Click, then pick a sleigh. It loses 2 speed.",
  boost: "Zoom ahead 3 spaces, no spin out.",
  coal: "Drops behind you. Next sleigh spins out.",
  swap: "Trade places with the sleigh just ahead.",
  freeze: "The leader doesn't move this round.",
  shield: "Always on: blocks the next snowball or spin out.",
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
  /** A Shield took the hit. */
  shielded?: boolean;
};

export type Coal = { at: number; lane: Lane };

export type PieceRef = { id: string; name: string; tree: string };

export type RevealKind = "win" | "spin" | "snowball" | "boost" | "coal" | "lead" | "zoom" | "final" | "time" | "hit" | "ram" | "freeze" | "swap" | "yeti" | "fork" | "krampus" | "shield";

/** One reveal card: a headline and a line. */
export type RevealCard = { kind: RevealKind; title: string; line: string };

/** What happened in one round, for the 2 second reveal and the slide on the big screen. */
export type RoundResult = RevealCard & {
  round: number;
  at: number;
  /** Where each sleigh started and ended this round. */
  moves: { id: string; from: number; to: number; spun: boolean; boosted?: true; route?: Route; rammed?: true; frozen?: true }[];
  /**
   * Extra cards after the first, when several hits land in one round (a yeti volley and a
   * RAMMED, a spin-out and a snowball, and so on). Each is visible for REVEAL_MS. No speed
   * loss is ever left without a card.
   */
  more?: RevealCard[];
};

/** Every card this result will show, first then the extras, each for REVEAL_MS after the move. */
export function resultCards(result: Pick<RoundResult, "kind" | "title" | "line" | "more">): RevealCard[] {
  return [{ kind: result.kind, title: result.title, line: result.line }, ...(result.more ?? [])];
}

/** How long the show phase lasts for this result: the 1 second slide plus 2 seconds per card. */
export function showMsFor(result: Pick<RoundResult, "kind" | "title" | "line" | "more">): number {
  return MOVE_MS + REVEAL_MS * Math.max(1, resultCards(result).length);
}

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

/** Which way a sleigh takes at a fork. */
export type Route = "short" | "safe";

/** Surprise events: one card on the big screen every 2 or 3 rounds, each a one-line rule for that round. */
export type EventKind = "blizzard" | "stampede" | "candy" | "krampus" | "yeti";
export const EVENT_KINDS: readonly EventKind[] = ["blizzard", "stampede", "candy", "krampus", "yeti"];
export type RoundEvent = { kind: EventKind; round: number; at: number; lane: Lane | null; presents: Present[] };
export const EVENT_TITLE: Record<EventKind, string> = {
  blizzard: "BLIZZARD!",
  stampede: "REINDEER STAMPEDE!",
  candy: "CANDY RUSH!",
  krampus: "KRAMPUS CHASE!",
  yeti: "YETI CROSSING!",
};
const LANE_NAME = ["left", "middle", "right"] as const;
/** The event's one rule, in one short line. */
export function eventLine(event: Pick<RoundEvent, "kind" | "lane">): string {
  switch (event.kind) {
    case "blizzard":
      return "Speed capped at 3 this round.";
    case "stampede":
      return `Reindeer in the ${LANE_NAME[event.lane ?? 1]} lane: steer out or lose 2 speed.`;
    case "candy":
      return "Extra presents on the road this round.";
    case "krampus":
      return "The last 3 sleighs zoom ahead 2 spaces.";
    case "yeti":
      return "The yeti throws a snowball at everyone. Click DUCK!";
  }
}
/** How long the event card shows on the big screen; the yeti throws once it's gone. */
export const EVENT_CARD_MS = 2_000;
export const YETI_DELAY_MS = 2_200;
export const BLIZZARD_CAP = 3;
export const STAMPEDE_HIT = 2;
export const KRAMPUS_SQUARES = 2;
export const CANDY_PRESENTS = 4;
const YETI: PieceRef = { id: "yeti", name: "The yeti", tree: "" };
export const isYeti = (t: Pick<Throw, "from">) => t.from.id === YETI.id;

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
  /** This round's surprise event, if any. */
  event: RoundEvent | null;
  /** The round the next surprise event comes. */
  nextEventRound: number;
  /** SHORTCUT or SAFE ROAD, for players at a fork this round. */
  routes: Record<string, Route>;
  /** The round each pair of sleighs last bumped (key: the two ids, sorted). A pair can't bump again for BUMP_COOLDOWN_ROUNDS. */
  bumpedAt?: Record<string, number>;
  /** Test mode only: how the next SHORTCUT goes (set by applyTest, which refuses in production). Cleared when the round resolves. */
  testShortcut?: "win" | "spin" | null;
  /** A short on-screen notice (test-mode drops, etc.). Hidden once `until` has passed. */
  notice?: { title: string; line: string; until: number } | null;
  /** Rounds in a row each sleigh made no progress (frozen, or shoved back as far as it drove). At STUCK_LIMIT, the next round can't freeze or ram it. */
  stuck?: Record<string, number>;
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
    event: null,
    nextEventRound: FIRST_EVENT_ROUND,
    routes: {},
    bumpedAt: {},
    stuck: {},
  };
}

/**
 * A bump is a moment, not a habit. The same two sleighs can't bump again for this many rounds (so a pair
 * stuck side by side bumps about once every 6 or 7 rounds, not every round), and a sleigh that was just
 * shoved can't be shoved again for a few rounds (so a crowd doesn't pile onto one sleigh).
 */
export const BUMP_COOLDOWN_ROUNDS = 6;
export const BUMP_VICTIM_COOLDOWN_ROUNDS = 3;
/** And a crowd still gets room to breathe: no bump in the 2 rounds after a round that had one. */
export const BUMP_GAP_ROUNDS = 3;
/** No sleigh makes zero progress more than this many rounds in a row: after that, a freeze or a bump can't hold it back. */
export const STUCK_LIMIT = 2;
/** A sleigh is about 5 spaces long on the big screen, so a faster one ending within this many spaces behind (or past) a slower one has touched it. */
export function bumpReach(players: number): number {
  return players <= 2 ? 8 : players <= SMALL_GROUP ? 4 : players <= 5 ? 2 : 0;
}
export const SMALL_GROUP = 3;
/** Nose-to-tail bumps start after the opening rounds, when everyone is still bunched at the start line. */
export const NOSE_TO_TAIL_FROM_ROUND = 3;
/** Rounds between any two bump rounds: 3 in a small group, longer in a big one so a bump stays a special moment. */
export function bumpGap(players: number): number {
  return Math.max(BUMP_GAP_ROUNDS, Math.min(8, Math.round(players * 0.55)));
}

/** The first surprise event comes in round 3, then one every 2 or 3 rounds. */
export const FIRST_EVENT_ROUND = 3;

/** The fork this sleigh can reach this round (even at one more speed), if any. */
export function forkAhead(player: Pick<BoardPlayer, "pos" | "speed">): number | null {
  const reach = Math.min(MAX_SPEED, player.speed + 1);
  return FORKS.find((f) => f - player.pos >= 1 && f - player.pos <= reach) ?? null;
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
  return bump(state, { phase: "pick", round: 1, picks: {}, using: [], throws: [], routes: {}, event: null, nextEventRound: FIRST_EVENT_ROUND, bumpedAt: {}, stuck: {}, roundEndsAt: now + ROUND_MS, clockStart: now });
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

/** At a fork: SHORTCUT (faster, might spin out) or SAFE ROAD. This replaces steering for that round. */
export function chooseRoute(input: BoardState, playerId: string, route: unknown, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const state = tick(input, now, options.random);
  assertRound(state, round);
  const player = findPlayer(state, playerId);
  if (route !== "short" && route !== "safe") throw new BoardError("Pick SHORTCUT or SAFE ROAD.");
  if (forkAhead(player) == null) throw new BoardError("No fork ahead of you right now.", 409);
  // Test mode: a forced SHORTCUT stays locked, so SAFE ROAD can't undo it.
  if (state.testShortcut && state.routes[playerId] === "short" && route === "safe") throw new BoardError("This shortcut is locked in test mode.", 409);
  if (state.routes[playerId] === route) return seen(state, playerId);
  return bump(seen(state, playerId), { routes: { ...state.routes, [playerId]: route } });
}

/**
 * One player request, applied in a fixed order: steer (or fork pick) first, then items, then
 * the speed, which locks the round. So a speed click that carries its round's steer can never
 * lose it, even when it's the last pick and the round goes at once.
 */
export function applyPlayerMove(current: BoardState, playerId: string, body: Record<string, unknown>, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  let next = tick(current, now, options.random);
  if (body.duck !== undefined) return duck(next, playerId, { ...options, now });
  if (body.vote !== undefined) return voteElf(next, playerId, body.vote, { ...options, now });
  if (body.steer !== undefined || body.lane !== undefined) next = steer(next, playerId, { dir: body.steer, lane: body.lane }, body.round, { ...options, now });
  if (body.route !== undefined) next = chooseRoute(next, playerId, body.route, body.round, { ...options, now });
  if (body.throwAt !== undefined) next = throwSnowball(next, playerId, body.throwAt, body.round, { ...options, now });
  if (body.useItem !== undefined) next = armItem(next, playerId, body.useItem, body.round, { ...options, now });
  if (body.choice !== undefined) next = pick(next, playerId, body.choice, body.round, { ...options, now });
  return next;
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
    if (t.ducked) return { ...t, settled: true };
    // A Shield takes the hit (and is used up).
    if (players.find((p) => p.id === t.to.id)?.item === "shield") {
      players = players.map((p) => (p.id === t.to.id ? { ...p, item: null } : p));
      return { ...t, settled: true, shielded: true };
    }
    players = players.map((p) => (p.id === t.to.id ? { ...p, speed: Math.max(MIN_SPEED, p.speed - SNOWBALL_HIT) } : p));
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
  if (targetId === playerId) throw new BoardError("You can't vote for your own sleigh.");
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
  // A Shield is always on: nothing to arm.
  if (player.item === "shield") return seen(state, playerId);
  // Arm only: a second click never switches it back off.
  if (on === false || state.using.includes(playerId)) return seen(state, playerId);
  return bump(seen(state, playerId), { using: [...state.using, playerId] });
}

/** Everyone who is here has picked. Idle players (no click for 2 rounds) aren't waited for. */
export function allPicked(state: BoardState): boolean {
  const here = state.players.filter((p) => !isIdle(state, p.id) || state.picks[p.id] != null);
  return here.length > 0 && here.every((p) => state.picks[p.id] != null);
}

/**
 * "X of Y locked in" on the big screen. Y is every racer still in the room (they are all on the
 * board). Auto-held idle players are not dropped from Y — the round still does not wait for them
 * (see allPicked), but the count must match the sleighs the room can see.
 */
export function lockedInTally(players: readonly { picked: boolean }[]): { picked: number; total: number } {
  return { picked: players.filter((p) => p.picked).length, total: players.length };
}

/**
 * Place and lock-in line for a player's phone. Y is every racer in the room, the same
 * number the host shows — never a roster filtered down to just this sleigh.
 */
export function playerFieldTally(
  view: { players: readonly { id: string; picked: boolean }[]; phase: string; you: { id: string; rank: number } | null },
  pendingChoice = false,
): { place: number; field: number; locked: number } {
  const field = view.players.length;
  const youId = view.you?.id;
  const locked =
    view.phase === "pick"
      ? view.players.filter((p) => p.picked || (pendingChoice && youId != null && p.id === youId)).length
      : 0;
  return { place: view.you?.rank ?? 0, field, locked };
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

/** "1 space" or "3 spaces": the one unit in every line a player reads. */
export function spaces(n: number): string {
  return `${n} ${n === 1 ? "space" : "spaces"}`;
}

/** The one hit line: "Frost loses 2 speed.", "Frost and Holly lose 2 speed.", "Every sleigh loses 2 speed." */
export function lossLine(names: string[], amount: number, everyone = false): string {
  if (everyone) return `Every sleigh loses ${amount} speed.`;
  return `${listNames(names)} ${names.length === 1 ? "loses" : "lose"} ${amount} speed.`;
}

/**
 * The yeti's headline and line. `got` are the sleighs it hit, `total` how many it threw at.
 * Only says "ducked in time" when someone actually did, singular and plural.
 */
export function yetiCopy(got: string[], total: number, anyShield = false): { title: string; line: string } {
  const rest = Math.max(0, total - got.length);
  if (got.length === 0) {
    return { title: "NOBODY GOT HIT!", line: total === 1 ? "The yeti's snowball sailed right over." : "Everyone ducked the yeti's snowballs." };
  }
  const title = got.length === 1 ? `THE YETI GOT ${got[0].toUpperCase()}!` : got.length === total ? "THE YETI GOT EVERYONE!" : `THE YETI GOT ${got.length} SLEIGHS!`;
  const hit = lossLine(got, SNOWBALL_HIT, got.length === total && total > 1);
  if (rest === 0) return { title, line: hit };
  const verb = anyShield ? "dodged it" : "ducked in time";
  return { title, line: `${hit} ${rest === 1 ? `The other sleigh ${verb}.` : `Everyone else ${verb}.`}` };
}

/** What the fork reveal says: one line per road, "{name} took the shortcut." and "{name} took the safe road." */
export function forkCopy(short: string[], safe: string[]): { title: string; line: string } {
  const safeLine = safe.length ? `${listNames(safe)} took the safe road.` : "";
  if (short.length === 0) return { title: "SAFE ROAD!", line: safeLine };
  const shortLine = `${listNames(short)} took the shortcut.`;
  return { title: "SHORTCUT!", line: safeLine ? `${shortLine} ${safeLine}` : shortLine };
}

/** A shortcut spin out: "{name} took the shortcut and spun out." */
export function shortcutSpinLine(names: string[]): string {
  return `${listNames(names)} took the shortcut and spun out.`;
}

/** Spoken hazard names on a SPIN OUT card, taken from the board (Ice, Snowdrift) plus coal. Never invented. */
export const HAZARD_SPOKEN: Record<HazardKind | "coal", string> = { ice: "ice", drift: "a snowdrift", coal: "coal" };

/** "{name} hit ice and spun out." Same names, one card; different hazards get separate cards. */
export function spinOutLine(names: string[], how: HazardKind | "coal"): string {
  return `${listNames(names)} hit ${HAZARD_SPOKEN[how]} and spun out.`;
}


/** Everyone in front first: who is leading right now (farthest, then fastest, then who joined first). */
export function standings(players: BoardPlayer[]): BoardPlayer[] {
  return [...players].sort((a, b) => b.pos - a.pos || b.speed - a.speed || a.joinedAt - b.joinedAt);
}

/**
 * The heart of the game. Order inside a round:
 * 1. Any snowball still in the air lands. 2. Everyone's new speed from their pick.
 * 3. Coal is dropped where its owner starts, in their lane. 4. Every sleigh drives its speed at the
 * same time in its lane: the first hazard in that lane it passes at speed 5 (or, sometimes, at speed 4) spins it out there
 * (speed back to 1); coal in its lane spins out the first sleigh to reach it, at any speed.
 * 5. Candy Cane Boosts add 3 squares, safely. 6. Presents in your lane hand an item to empty hands.
 * 7. The Pole, the final lap and the clock.
 */
export function resolveRound(input: BoardState, now: number, random: () => number = Math.random): BoardState {
  if (input.phase !== "pick") return input;
  const state = settleThrows(input, Number.POSITIVE_INFINITY);
  const byId = new Map(state.players.map((p) => [p.id, { ...p }]));
  const usable = (id: string) => {
    const item = byId.get(id)?.item;
    return !!item && item !== "snowball" && item !== "shield";
  };
  const using = new Set(state.using.filter(usable));
  const startPos = new Map(state.players.map((p) => [p.id, p.pos]));
  const startOrder = standings(state.players);
  const event = state.event && state.event.round === state.round ? state.event : null;

  for (const p of byId.values()) p.speed = applyChoice(p.speed, state.picks[p.id]);

  // REINDEER STAMPEDE: sleighs still in the trampled lane lose 2 speed.
  const trampled: string[] = [];
  if (event?.kind === "stampede") {
    for (const p of byId.values()) {
      if (p.lane !== event.lane) continue;
      p.speed = Math.max(MIN_SPEED, p.speed - STAMPEDE_HIT);
      trampled.push(p.name);
    }
  }
  // BLIZZARD: nobody drives faster than 3 this round (their speed comes back after).
  const drive = new Map([...byId.values()].map((p) => [p.id, event?.kind === "blizzard" ? Math.min(BLIZZARD_CAP, p.speed) : p.speed]));
  // FREEZE THE LEADER: the sleigh in front (not the one using it) doesn't move.
  const freezers = [...using].filter((id) => byId.get(id)?.item === "freeze");
  let frozenId: string | null = null;
  if (freezers.length) {
    const target = startOrder.find((p) => !freezers.includes(p.id));
    // (A sleigh that has already made no progress STUCK_LIMIT rounds in a row can't be frozen again.)
    if (target && (state.stuck?.[target.id] ?? 0) < STUCK_LIMIT) {
      frozenId = target.id;
      drive.set(target.id, 0);
    }
  }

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

  // Forks: a sleigh that passes one this round takes its SHORTCUT or the SAFE ROAD (safe unless it picked).
  const routeOf = new Map<string, Route>();
  for (const p of byId.values()) {
    const from = startPos.get(p.id) ?? 0;
    const d = drive.get(p.id) ?? 0;
    if (FORKS.some((f) => f > from && f <= from + d)) routeOf.set(p.id, state.routes[p.id] ?? "safe");
  }

  // Drive. Coal goes to whoever reaches it first: fewest squares to go, then the faster sleigh.
  const plans = [...byId.values()].map((p) => {
    const from = startPos.get(p.id) ?? 0;
    const d = drive.get(p.id) ?? 0;
    let stop: number | null = null;
    let hit: "hazard" | "coal" | "shortcut" | null = null;
    let hazardKind: HazardKind | null = null;
    if (routeOf.get(p.id) === "short") {
      // Off the road: no hazards or coal out there, but it might spin you out at the fork.
      const fork = FORKS.find((f) => f > from && f <= from + d)!;
      const risky = state.testShortcut === "spin" ? true : state.testShortcut === "win" ? false : random() < SHORTCUT_RISK;
      if (risky) {
        stop = fork;
        hit = "shortcut";
      }
      return { p, from, d, stop, hit, hazardKind };
    }
    for (let sq = from + 1; sq <= from + d; sq += 1) {
      const kind = hazardAt(sq, p.lane);
      if (kind && wouldSpin(d, random)) {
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
    return { p, from, d, stop, hit, hazardKind };
  });
  const coalClaims = new Map<string, (typeof plans)[number]>();
  const key = (sq: number, lane: Lane) => `${sq}:${lane}`;
  for (const plan of plans) {
    if (plan.hit !== "coal" || plan.stop == null) continue;
    const k = key(plan.stop, plan.p.lane);
    const best = coalClaims.get(k);
    const time = (plan.stop - plan.from) / plan.d;
    if (!best || time < (best.stop! - best.from) / best.d) coalClaims.set(k, plan);
  }
  const spun: { name: string; how: string; short: boolean }[] = [];
  const spunIds = new Set<string>();
  const shielded: string[] = [];
  for (const plan of plans) {
    const { p, from, d } = plan;
    if (plan.hit === "coal" && plan.stop != null && coalClaims.get(key(plan.stop, p.lane)) !== plan) {
      // Someone else hit this coal first. Drive on, checking hazards past it.
      let stop: number | null = null;
      let kind: HazardKind | null = null;
      for (let sq = plan.stop; sq <= from + d; sq += 1) {
        const h = hazardAt(sq, p.lane);
        if (h && wouldSpin(d, random)) {
          stop = sq;
          kind = h;
          break;
        }
      }
      plan.stop = stop;
      plan.hit = stop != null ? "hazard" : null;
      plan.hazardKind = kind;
    }
    if (plan.stop != null && p.item === "shield") {
      // The Shield takes it: drive straight through (coal is smashed).
      p.item = null;
      shielded.push(p.name);
      if (plan.hit === "coal") coal = coal.filter((c) => !(c.at === plan.stop && c.lane === p.lane));
      plan.stop = null;
    }
    if (plan.stop != null) {
      p.pos = plan.stop;
      p.speed = MIN_SPEED;
      spunIds.add(p.id);
      spun.push({
        name: p.name,
        how: plan.hit === "coal" ? "coal" : plan.hit === "shortcut" ? "shortcut" : (plan.hazardKind ?? "ice"),
        short: plan.hit === "shortcut",
      });
      if (plan.hit === "coal") coal = coal.filter((c) => !(c.at === plan.stop && c.lane === p.lane));
    } else {
      p.pos = from + d + (routeOf.get(p.id) === "short" ? SHORTCUT_BONUS : 0);
    }
  }

  const boosted: string[] = [];
  for (const id of using) {
    const p = byId.get(id)!;
    if (p.item !== "boost") continue;
    p.pos += BOOST_SQUARES;
    boosted.push(p.name);
  }
  // SWAP: trade places with the sleigh just ahead (after everyone has moved).
  const swaps: { a: string; b: string }[] = [];
  const swappedIds = new Set<string>();
  for (const id of using) {
    const p = byId.get(id)!;
    if (p.item !== "swap") continue;
    const ahead = [...byId.values()].filter((o) => o.id !== p.id && o.pos > p.pos && (state.stuck?.[o.id] ?? 0) < STUCK_LIMIT).sort((x, y) => x.pos - y.pos)[0];
    if (!ahead) continue;
    [p.pos, ahead.pos] = [ahead.pos, p.pos];
    swaps.push({ a: p.name, b: ahead.name });
    swappedIds.add(p.id);
    swappedIds.add(ahead.id);
  }
  const freezerNames = freezers.map((id) => byId.get(id)!.name);
  for (const id of using) byId.get(id)!.item = null;

  // KRAMPUS CHASE: the last 3 sleighs (at the start of the round) get a push.
  const chased: string[] = [];
  if (event?.kind === "krampus" && startOrder.length > 3) {
    for (const back of startOrder.slice(-3)) {
      const p = byId.get(back.id)!;
      p.pos += KRAMPUS_SQUARES;
      chased.push(p.name);
    }
  }

  // Presents: empty hands pick one up. Back of the pack gets the good stuff, the leader mostly snowballs and coal.
  const extra = event?.kind === "candy" ? event.presents : [];
  const rankOf = new Map(startOrder.map((p, i) => [p.id, startOrder.length > 1 ? i / (startOrder.length - 1) : 0.5]));
  for (const p of byId.values()) {
    if (p.item) continue;
    const from = startPos.get(p.id) ?? 0;
    for (let sq = from + 1; sq <= p.pos; sq += 1) {
      if (isPresent(sq, p.lane) || extra.some((x) => x.at === sq && x.lane === p.lane)) {
        p.item = itemFor(rankOf.get(p.id) ?? 0.5, random);
        break;
      }
    }
  }

  const cap = TRACK_LENGTH + OVERSHOOT;
  for (const p of byId.values()) p.pos = Math.min(cap, p.pos);

  // BUMPING: two sleighs ending on the same square in the same lane: the faster one shoves the other back 1.
  const rams: { by: string; hit: string }[] = [];
  const rammedIds = new Set<string>();
  const spots = new Map<string, BoardPlayer[]>();
  for (const p of byId.values()) {
    if (p.pos <= 0 || p.pos >= TRACK_LENGTH) continue;
    const k = key(p.pos, p.lane);
    spots.set(k, [...(spots.get(k) ?? []), p]);
  }
  const bumpedAt = { ...(state.bumpedAt ?? {}) };
  const quiet = bumpedAt.last != null && state.round - bumpedAt.last < bumpGap(state.players.length);
  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  // Who bumps whom: (1) two sleighs ending on the same space in the same lane, the faster one wins;
  // (2) a pass-through: a faster sleigh that started behind a slower one in the same lane and ended in front of it.
  const bumps: { top: BoardPlayer; victim: BoardPlayer }[] = [];
  for (const group of spots.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => (drive.get(b.id) ?? 0) - (drive.get(a.id) ?? 0) || (startPos.get(b.id) ?? 0) - (startPos.get(a.id) ?? 0) || a.joinedAt - b.joinedAt);
    const [top, ...rest] = group;
    for (const victim of rest) bumps.push({ top, victim });
  }
  // (In a group of 3 or fewer, a sleigh in the next lane over counts too: a side-swipe.)
  const lanesTouch = (x: number, y: number) => x === y || (state.players.length <= SMALL_GROUP && Math.abs(x - y) === 1);
  const live = [...byId.values()].filter((p) => p.pos > 0 && p.pos < TRACK_LENGTH && routeOf.get(p.id) !== "short");
  const reach = bumpReach(state.players.length);
  for (let i = 0; i < live.length; i += 1) {
    for (let j = i + 1; j < live.length; j += 1) {
      const [x, y] = [live[i], live[j]];
      if (!lanesTouch(x.lane, y.lane) || swappedIds.has(x.id) || swappedIds.has(y.id)) continue;
      const x0 = startPos.get(x.id) ?? 0;
      const y0 = startPos.get(y.id) ?? 0;
      const dx = drive.get(x.id) ?? 0;
      const dy = drive.get(y.id) ?? 0;
      // A pass: started behind, ended in front. The one passed gets shoved.
      if (x0 < y0 && x.pos > y.pos && !spunIds.has(y.id) && frozenId !== y.id) bumps.push({ top: x, victim: y });
      else if (y0 < x0 && y.pos > x.pos && !spunIds.has(x.id) && frozenId !== x.id) bumps.push({ top: y, victim: x });
      // Nose to tail: ending within `reach` spaces. The faster one (or, at the same speed, the one behind) shoves the one in front.
      else if (reach > 0 && state.round > NOSE_TO_TAIL_FROM_ROUND && Math.abs(x.pos - y.pos) <= reach) {
        const [top, victim] = dx !== dy ? (dx > dy ? [x, y] : [y, x]) : x.pos <= y.pos ? [x, y] : [y, x];
        if (!spunIds.has(victim.id) && frozenId !== victim.id) bumps.push({ top, victim });
      }
    }
  }
  for (const { top, victim: p } of bumps) {
    if (quiet || (state.stuck?.[p.id] ?? 0) >= STUCK_LIMIT) continue;
    const pair = bumpedAt[pairKey(top.id, p.id)];
    if (pair != null && state.round - pair < BUMP_COOLDOWN_ROUNDS) continue;
    const shoved = bumpedAt[`v:${p.id}`];
    if (shoved != null && state.round - shoved < BUMP_VICTIM_COOLDOWN_ROUNDS) continue;
    bumpedAt[pairKey(top.id, p.id)] = state.round;
    bumpedAt[`v:${p.id}`] = state.round;
    p.pos = Math.max(0, p.pos - 1);
    rammedIds.add(p.id);
    rams.push({ by: top.name, hit: p.name });
  }
  if (rams.length) bumpedAt.last = state.round;

  const stuck: Record<string, number> = {};
  for (const p of byId.values()) stuck[p.id] = p.pos - (startPos.get(p.id) ?? 0) <= 0 ? (state.stuck?.[p.id] ?? 0) + 1 : 0;

  const players = state.players.map((p) => byId.get(p.id)!);
  const boostedIds = new Set([...using].filter((id) => state.players.find((p) => p.id === id)?.item === "boost"));
  const moves = players.map((p) => ({
    id: p.id,
    from: startPos.get(p.id) ?? 0,
    to: p.pos,
    spun: spunIds.has(p.id),
    ...(boostedIds.has(p.id) ? { boosted: true as const } : {}),
    ...(routeOf.has(p.id) ? { route: routeOf.get(p.id)! } : {}),
    ...(rammedIds.has(p.id) ? { rammed: true as const } : {}),
    ...(frozenId === p.id ? { frozen: true as const } : {}),
  }));
  // Snowballs that hit this round (thrown since the last round's reveal). The yeti's are counted on their own.
  const since = state.result?.at ?? -Infinity;
  const hitThisRound = state.throws.filter((t) => t.at > since && !t.ducked && !t.shielded && !isYeti(t));
  const yetiThrows = state.throws.filter((t) => t.at > since && isYeti(t));
  for (const t of state.throws) if (t.at > since && t.shielded) shielded.push(t.to.name);

  const oldLeader = standings(state.players)[0];
  const order = standings(players);
  const leader = order[0];
  const reachedPole = players.some((p) => p.pos >= TRACK_LENGTH);
  const clockEnd = state.clockStart != null ? state.clockStart + state.clockMinutes * 60_000 : null;
  const timeUp = clockEnd != null && now >= clockEnd;

  let deck = state.jokeDeck;
  let phase: BoardState["phase"] = "show";
  let finalLap = state.finalLap;
  let winnerId: string | null = null;
  let endReason: BoardState["endReason"] = null;

  // Every hit that changes a sleigh's speed (or freezes, swaps or rams it) gets its own card.
  // Several can land in one round: they show one after another, each for REVEAL_MS. RAMMED never
  // buries a yeti volley, a stampede, a snowball or a spin-out.
  const cards: RevealCard[] = [];
  const add = (kind: RevealKind, title: string, line: string) => cards.push({ kind, title, line });

  if (spun.length) {
    // Group by what they hit: one card if they all hit the same hazard, a queued card each if they did not.
    const groups: { key: "shortcut" | HazardKind | "coal"; names: string[] }[] = [];
    for (const x of spun) {
      const key = x.short ? "shortcut" : (x.how as HazardKind | "coal");
      const g = groups.find((e) => e.key === key);
      if (g) g.names.push(x.name);
      else groups.push({ key, names: [x.name] });
    }
    for (const g of groups) {
      const drawn = nextJoke({ ...state, jokeDeck: deck }, random);
      deck = drawn.deck;
      const what = g.key === "shortcut" ? shortcutSpinLine(g.names) : spinOutLine(g.names, g.key);
      add("spin", "SPIN OUT!", `${what}\n${drawn.joke.q}\n${drawn.joke.a}`);
    }
  }
  if (yetiThrows.length) {
    const got = yetiThrows.filter((t) => !t.ducked && !t.shielded).map((t) => t.to.name);
    const copy = yetiCopy(got, yetiThrows.length, yetiThrows.some((t) => t.shielded));
    add("yeti", copy.title, copy.line);
  }
  if (trampled.length) add("spin", "STAMPEDE!", lossLine(trampled, STAMPEDE_HIT));
  if (hitThisRound.length) {
    const t = hitThisRound[hitThisRound.length - 1];
    const names = [...new Set(hitThisRound.map((h) => h.to.name))];
    add("hit", `${t.to.name.toUpperCase()} GOT SNOWBALLED!`, lossLine(names, SNOWBALL_HIT));
  }
  if (frozenId) {
    const frozen = byId.get(frozenId)!;
    add("freeze", `${frozen.name.toUpperCase()} IS FROZEN!`, `${listNames(freezerNames)} froze the leader. No move this round.`);
  }
  if (swaps.length) {
    const sw = swaps[0];
    add("swap", "SWAP!", `${sw.a} traded places with ${sw.b}.`);
  }
  if (rams.length) {
    const r = rams[0];
    add("ram", `${r.by.toUpperCase()} RAMMED ${r.hit.toUpperCase()}!`, `${listNames(rams.map((x) => x.hit))} ${rams.length === 1 ? "gets" : "get"} shoved back ${spaces(1)}.`);
  }

  if (cards.length === 0 && !(state.finalLap || timeUp)) {
    if (boosted.length) add("boost", "BOOST!", `${listNames(boosted)} zoomed ahead on a candy cane.`);
    else if (shielded.length) add("shield", `${shielded[0].toUpperCase()}'S SHIELD HELD!`, `${listNames(shielded)} shrugged it off.`);
    else if (routeOf.size) {
      const short = [...routeOf].filter(([, r]) => r === "short").map(([id]) => byId.get(id)!.name);
      const safe = [...routeOf].filter(([, r]) => r === "safe").map(([id]) => byId.get(id)!.name);
      const copy = forkCopy(short, safe);
      add("fork", copy.title, copy.line);
    } else if (chased.length) add("krampus", "KRAMPUS CHASE!", `${listNames(chased)} fled ahead ${spaces(KRAMPUS_SQUARES)}.`);
    else if (coalDroppers.length) add("coal", "COAL DROPPED!", `${listNames(coalDroppers)} left a lump of coal on the road. Watch out!`);
    else if (oldLeader && leader.id !== oldLeader.id) add("lead", "NEW LEADER!", `${leader.name} takes the lead.`);
    else {
      const ranked = [...moves].sort((a, b) => b.to - b.from - (a.to - a.from) || (order.findIndex((p) => p.id === a.id) - order.findIndex((p) => p.id === b.id)))[0];
      const mover = players.find((p) => p.id === ranked?.id) ?? leader;
      const gained = ranked ? ranked.to - ranked.from : 0;
      add("zoom", `${mover.name.toUpperCase()} ZOOMS!`, mover.id === leader.id ? `Up ${gained} ${gained === 1 ? "space" : "spaces"} and still in front.` : `Up ${gained} ${gained === 1 ? "space" : "spaces"}. ${leader.name} still leads.`);
    }
  }

  if (state.finalLap || timeUp) {
    phase = "won";
    winnerId = leader.id;
    endReason = state.finalLap ? "pole" : "time";
    add("win", `${leader.name} WINS!`, state.finalLap ? "Farthest past the North Pole. Merry Christmas!" : `Time's up, and ${leader.name} made it the farthest. Merry Christmas!`);
  } else if (reachedPole) {
    finalLap = true;
    if (cards.length === 1 && (cards[0].kind === "zoom" || cards[0].kind === "lead")) {
      cards[0] = { kind: "final", title: "FINAL LAP!", line: `${leader.name} reached the North Pole. One more round. Farthest wins!` };
    } else {
      cards[cards.length - 1].line += "\nFINAL LAP: one more round. Farthest wins!";
    }
  }

  const first = cards[0]!;
  const more = cards.slice(1);
  const result: RoundResult = { round: state.round, at: now, kind: first.kind, title: first.title, line: first.line, moves, ...(more.length ? { more } : {}) };

  const missed: Record<string, number> = {};
  for (const p of players) missed[p.id] = state.active.includes(p.id) || state.picks[p.id] != null ? 0 : (state.missed[p.id] ?? 0) + 1;
  return bump(state, {
    players,
    phase,
    picks: {},
    using: [],
    routes: {},
    active: [],
    missed,
    roundEndsAt: null,
    showUntil: now + showMsFor(result),
    coal,
    result,
    finalLap,
    winnerId,
    endReason,
    jokeDeck: deck,
    bumpedAt,
    stuck,
    testShortcut: null,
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
    if (voter !== target && state.players.some((p) => p.id === voter) && alive.includes(target)) counts.set(target, (counts.get(target) ?? 0) + 1);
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

/** Back of the pack gets the best items; the leader mostly gets snowballs and coal. `rank` is 0 for 1st, 1 for last. */
const ITEM_ODDS: { upTo: number; odds: [Item, number][] }[] = [
  { upTo: 1 / 3, odds: [["snowball", 62], ["coal", 12], ["boost", 26]] },
  { upTo: 2 / 3, odds: [["snowball", 34], ["boost", 26], ["shield", 20], ["coal", 6], ["swap", 14]] },
  { upTo: 1, odds: [["boost", 25], ["swap", 25], ["freeze", 20], ["shield", 20], ["snowball", 10]] },
];
export function itemFor(rank: number, random: () => number): Item {
  const { odds } = ITEM_ODDS.find((o) => rank <= o.upTo) ?? ITEM_ODDS[ITEM_ODDS.length - 1];
  const total = odds.reduce((sum, [, w]) => sum + w, 0);
  let roll = random() * total;
  for (const [item, w] of odds) {
    roll -= w;
    if (roll < 0) return item;
  }
  return odds[odds.length - 1][0];
}

/** Every 2 or 3 rounds a surprise event: picked at random (never the same twice in a row). */
function makeEvent(state: BoardState, round: number, now: number, random: () => number, forced?: EventKind): RoundEvent {
  const last = state.event?.kind;
  const kinds = EVENT_KINDS.filter((k) => k !== last && (k !== "krampus" || state.players.length > 3));
  const kind = forced ?? kinds[Math.min(kinds.length - 1, Math.floor(random() * kinds.length))];
  const lane = kind === "stampede" ? (Math.min(2, Math.floor(random() * 3)) as Lane) : null;
  const presents: Present[] = [];
  if (kind === "candy") {
    // Extra presents just ahead of a few sleighs, never on a hazard or another present.
    const spots = [...state.players].sort(() => random() - 0.5).slice(0, CANDY_PRESENTS);
    for (const p of spots) {
      const at = p.pos + 2 + Math.floor(random() * 3);
      const lane = Math.min(2, Math.floor(random() * 3)) as Lane;
      if (at >= TRACK_LENGTH - 2 || hazardAt(at, lane) || isPresent(at, lane) || presents.some((x) => x.at === at && x.lane === lane)) continue;
      presents.push({ at, lane });
    }
  }
  return { kind, round, at: now, lane, presents };
}

/** A snowball at every sleigh, once the event card has shown: everyone gets a DUCK! moment. */
function yetiVolley(players: BoardPlayer[], seq: number, now: number): Throw[] {
  const at = now + YETI_DELAY_MS;
  return players.map((p, i) => ({ id: seq + i + 1, at, until: at + DUCK_MS, from: YETI, to: ref(p), ducked: false, settled: false }));
}

/** Who "throws" a test snowball (test mode only). */
const TEST_THROWER: PieceRef = { id: "test", name: "The test snowman", tree: "" };
export type TestWhat = "snowball" | "shield" | "shortcut-win" | "shortcut-spin" | "fork" | "boost" | "finish" | EventKind;
export const TEST_WHATS: readonly TestWhat[] = ["snowball", "shield", "shortcut-win", "shortcut-spin", "fork", "boost", "finish", ...EVENT_KINDS];

/**
 * Open a clean pick window for a test button: leave a reveal or an elf vote, and silence the
 * next surprise / elf, so the button always shows its own card (Fork never becomes an elf vote;
 * Shortcut: win never becomes a yeti).
 */
function openTestPick(state: BoardState, now: number, random: () => number): BoardState {
  let current = tick(state, now, random);
  if (current.phase === "lobby" || current.phase === "won") {
    throw new BoardError("Test mode works during a race. Start or wait for the next round.", 409);
  }
  if (current.phase === "show" || current.phase === "elf") {
    current = startNextRound(
      { ...current, elf: null, event: null, nextEventRound: current.round + 10_000, elfCount: Math.max(current.elfCount, ELF_MAX_PER_GAME) },
      now,
      random,
    );
  }
  if (current.phase !== "pick") throw new BoardError("Test mode works during a race. Start or wait for the next round.", 409);
  return bump(current, {
    event: null,
    elf: null,
    result: null,
    elfCount: Math.max(current.elfCount, ELF_MAX_PER_GAME),
    elfCountdown: 99,
    nextEventRound: current.round + 10_000,
    throws: current.throws.filter((t) => t.settled),
  });
}

/**
 * Test mode (previews and local only, never production; the API decides with `allowed`): drop a
 * snowball on a sleigh right now so its driver gets DUCK!, or start a surprise event this round.
 * Not allowed: nothing changes. Mid-race (a reveal or an elf vote) still works: the button
 * forces a clean pick window and its own card.
 */
export function applyTest(state: BoardState, what: unknown, options: ActOptions & { allowed: boolean; targetId?: unknown }): BoardState {
  if (!options.allowed) return state;
  const now = options.now ?? Date.now();
  const random = options.random ?? Math.random;
  if (!TEST_WHATS.includes(what as TestWhat)) throw new BoardError("Unknown test.");
  const current = openTestPick(state, now, random);
  if (what === "snowball") {
    const pool = current.players.filter((p) => !current.throws.some((t) => t.to.id === p.id && !t.settled));
    const target = (typeof options.targetId === "string" && current.players.find((p) => p.id === options.targetId)) || pool[Math.floor(random() * pool.length)];
    if (!target) throw new BoardError("Nobody to throw at.", 409);
    const shot: Throw = { id: current.seq + 1, at: now, until: now + DUCK_MS, from: TEST_THROWER, to: ref(target), ducked: false, settled: false };
    return bump(current, { throws: [...current.throws, shot], seq: current.seq + 1, roundEndsAt: Math.max(current.roundEndsAt ?? now, shot.until + THROW_HOLD_MS) });
  }
  const pickTarget = () => {
    const found = (typeof options.targetId === "string" && current.players.find((p) => p.id === options.targetId)) || current.players[Math.floor(random() * current.players.length)];
    if (!found) throw new BoardError("Nobody to pick.", 409);
    return found;
  };
  if (what === "shield") {
    // A SHIELD drop: the sleigh asked for finds one right now (it blocks the next snowball or spin out).
    // A notice goes up at once so the host is not blank for several seconds.
    const target = pickTarget();
    return bump(current, {
      players: current.players.map((p) => (p.id === target.id ? { ...p, item: "shield" as const } : p)),
      notice: { title: "SHIELD DROP!", line: `${target.name} found a shield.`, until: now + NOTICE_MS },
    });
  }
  if (what === "shortcut-win" || what === "shortcut-spin") {
    // A SHORTCUT result on demand: the sleigh asked for is put just before the first fork, takes the
    // SHORTCUT, and the round ends in a few seconds. "win" always gains the bonus, "spin" always spins out.
    // Clear this round's surprise event so a stampede or yeti cannot bury the shortcut card.
    const target = pickTarget();
    const fork = FORKS[0];
    return bump(seen(current, target.id), {
      players: current.players.map((p) => (p.id === target.id ? { ...p, pos: fork - 1, speed: Math.max(3, p.speed) } : p)),
      routes: { ...current.routes, [target.id]: "short" as const },
      picks: { ...current.picks, [target.id]: "hold" as const },
      testShortcut: what === "shortcut-win" ? "win" : "spin",
      event: null,
      throws: current.throws.filter((t) => t.settled),
      roundEndsAt: Math.min(current.roundEndsAt ?? now + 4000, now + 4000),
    });
  }
  if (what === "fork") {
    // Leave the round open so the driver can click SHORTCUT or SAFE ROAD.
    const target = pickTarget();
    const fork = FORKS[0];
    return bump(seen(current, target.id), {
      players: current.players.map((p) => (p.id === target.id ? { ...p, pos: fork - 1, speed: Math.max(3, p.speed) } : p)),
      event: null,
      throws: current.throws.filter((t) => t.settled),
      routes: Object.fromEntries(Object.entries(current.routes).filter(([id]) => id !== target.id)),
      testShortcut: null,
      notice: { title: "FORK!", line: `${target.name} is at a fork. Pick the shortcut or the safe road.`, until: now + NOTICE_MS },
      roundEndsAt: Math.max(current.roundEndsAt ?? now + 12_000, now + 12_000),
    });
  }
  if (what === "boost") {
    // Arm a candy-cane boost and end the round soon so the BOOST! card and the streak show.
    const target = pickTarget();
    return bump(seen(current, target.id), {
      players: current.players.map((p) => (p.id === target.id ? { ...p, item: "boost" as const } : p)),
      using: current.using.includes(target.id) ? current.using : [...current.using, target.id],
      picks: { ...current.picks, [target.id]: current.picks[target.id] ?? ("hold" as const) },
      event: null,
      throws: current.throws.filter((t) => t.settled),
      roundEndsAt: Math.min(current.roundEndsAt ?? now + 4000, now + 4000),
    });
  }
  if (what === "finish") {
    // Instant finish card: the sleigh is on the final lap, one space from the Pole, and the round resolves now.
    const target = pickTarget();
    const staged = bump(seen(current, target.id), {
      finalLap: true,
      event: null,
      throws: current.throws.filter((t) => t.settled),
      testShortcut: null,
      players: current.players.map((p) => (p.id === target.id ? { ...p, pos: TRACK_LENGTH - 1, speed: Math.max(4, p.speed) } : p)),
      picks: { ...current.picks, [target.id]: "up" as const },
    });
    return resolveRound(staged, now, random);
  }
  const event = makeEvent(current, current.round, now, random, what as EventKind);
  const volley = event.kind === "yeti" ? yetiVolley(current.players, current.seq, now) : [];
  const lastLanding = Math.max(0, ...volley.map((t) => t.until + THROW_HOLD_MS));
  return bump(current, {
    event,
    throws: [...current.throws, ...volley],
    seq: current.seq + volley.length,
    // Give the card and its rule a full round.
    roundEndsAt: Math.max(current.roundEndsAt ?? now, now + ROUND_MS / 2, lastLanding),
  });
}

function startNextRound(state: BoardState, now: number, random: () => number = Math.random): BoardState {
  // Keep a just-landed snowball around long enough for the host screen to show it.
  let throws = state.throws.filter((t) => t.until + THROW_SHOW_MS > now);
  const round = state.round + 1;
  let event: RoundEvent | null = null;
  let nextEventRound = state.nextEventRound ?? FIRST_EVENT_ROUND;
  let seq = state.seq;
  if (!state.finalLap && state.players.length >= 2 && round >= nextEventRound) {
    event = makeEvent(state, round, now, random);
    nextEventRound = round + 2 + (random() < 0.5 ? 1 : 0);
    if (event.kind === "yeti") {
      const volley = yetiVolley(state.players, seq, now);
      throws = [...throws, ...volley];
      seq += volley.length;
    }
  }
  return {
    ...state,
    phase: "pick",
    round,
    picks: {},
    using: [],
    routes: {},
    active: [],
    throws,
    seq,
    // The last event stays on record (screens check its round), so the next one is never the same.
    event: event ?? state.event ?? null,
    nextEventRound,
    roundEndsAt: now + ROUND_MS,
    showUntil: null,
    elf: null,
  };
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
      current = elf && elf.phase === "elf" ? elf : startNextRound(elf ?? current, at, random);
      current = { ...current, revision: current.revision + 1 };
    } else if (current.phase === "elf") {
      if (current.elf && !current.elf.target && current.elf.endsAt > current.elf.voteEndsAt) current = tallyElf(current, random);
      else current = { ...startNextRound(current, current.elf?.endsAt ?? now, random), revision: current.revision + 1 };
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

/** Boards made up on the spot because nothing usable was saved. Nobody else has seen this epoch yet: save it before showing it. */
const unsaved = new WeakSet<object>();
export const isUnsaved = (state: BoardState): boolean => unsaved.has(state);

/** Anything that isn't a Sleigh Kart state (an empty key, or the old board game) starts fresh. */
export function loadBoard(raw: unknown, now = Date.now()): BoardState {
  const value = typeof raw === "string" ? safeParse(raw) : raw;
  if (isBoardState(value)) return { ...freshBoard(), ...value };
  // A lost or unreadable board never goes back to revision 0: open screens only accept newer
  // revisions, so a fresh board starts from the clock (and as a new room).
  const old = value && typeof value === "object" ? (value as { revision?: unknown; epoch?: unknown }) : {};
  const after = Math.max(now, typeof old.revision === "number" ? old.revision + 1 : 0);
  const fresh: BoardState = { ...freshBoard(), revision: after, epoch: Math.max(now, typeof old.epoch === "number" ? old.epoch + 1 : 0) };
  unsaved.add(fresh);
  return fresh;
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
  you: { id: string; pick: Choice | null; item: Item | null; using: boolean; rank: number; lane: Lane; vote: string | null; fork: boolean; route: Route | null; routeLocked: boolean } | null;
  track: { length: number; hazards: typeof HAZARDS; presents: typeof PRESENTS; forks: typeof FORKS };
  /** This round's surprise event (also kept through the reveal that ends it). */
  event: RoundEvent | null;
  /** A short on-screen notice, if one is still up. */
  notice: { title: string; line: string; until: number } | null;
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
          fork: state.phase === "pick" && forkAhead(me) != null,
          route: state.routes?.[me.id] ?? null,
          routeLocked: !!(state.testShortcut && state.routes?.[me.id] === "short"),
        }
      : null,
    track: { length: TRACK_LENGTH, hazards: HAZARDS, presents: PRESENTS, forks: FORKS },
    event: state.event ?? null,
    notice: state.notice && now < state.notice.until ? state.notice : null,
  };
}

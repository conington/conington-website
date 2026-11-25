import { FINISH, GIFTS_TO_FINISH, JOKES, LOOP_BACK, previousOf, SPACES, START, STEPS_TO_FINISH, type Route } from "./board";
import { assignTree, isKnownTree, treeById } from "./trees";

export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS = 16;
/** How long the Grinch waits for a pick before it grabs from the player with the most gifts. */
export const GRINCH_PICK_MS = 30_000;
/** How long everyone has to pick a punchline. */
export const QUIZ_MS = 10_000;
/** How far a bumped tree goes back. */
export const BUMP_BACK = 3;
/** Each turn (and each choice in it) has this long before the server acts for the player. */
export const TURN_MS = 20_000;
/** Only every 3rd joke gets a punchline guess. The others show the joke and its answer. */
export const QUIZ_EVERY = 3;
/** The game clock. The host can change it before the first roll. */
export const DEFAULT_CLOCK_MINUTES = 30;
/** The mischievous elf: everything freezes this long while it picks a tree and moves it. */
export const ELF_MS = 5_000;
/** The spotlight shuffle inside the elf's 5 seconds, before the result shows. */
export const ELF_SHUFFLE_MS = 2_000;
export const ELF_MAX_PER_GAME = 3;
/** The elf strikes between turns, every 4 to 6 turns at random. */
export const ELF_MIN_GAP = 4;
export const ELF_MAX_GAP = 6;
export const MIN_CLOCK_MINUTES = 5;
export const MAX_CLOCK_MINUTES = 90;

export class BoardError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "BoardError";
    this.status = status;
  }
}

export type BoardPlayer = {
  id: string;
  name: string;
  tree: string;
  pos: number;
  gifts: number;
  /** Path picked at a fork, used on the next step out of it. */
  route: Route | null;
  joinedAt: number;
};

export type EventKind =
  | "roll"
  | "bust"
  | "joke"
  | "gift"
  | "ladder"
  | "slide"
  | "fork"
  | "loop"
  | "win"
  | "move"
  | "skip"
  | "grinch"
  | "grinch-miss"
  | "steal"
  | "final"
  | "elf";

export type PieceRef = { id: string; name: string; tree: string };

export type BoardEvent = {
  seq: number;
  /** Server time of the event, so screens can show a pop-up for a few seconds. */
  at: number;
  playerId: string;
  name: string;
  tree: string;
  /** The die for this event, if one was rolled. */
  roll: number | null;
  /** Squares moved on Stop, or the total lost to a 1. */
  total: number | null;
  kind: EventKind;
  /** Short plain line, for example "Moved 7. Snow Fox found a gift!" */
  text: string;
  /** While a punchline guess is open, `a` is blank on every screen. */
  joke: { q: string; a: string } | null;
  byHost: boolean;
  /** A ladder or slide this move rode, for the bounce on the big screen. */
  via: "ladder" | "slide" | null;
  /** Trees bumped back by this move. */
  bumped: PieceRef[];
  /** Who lost a gift to the Grinch. */
  victim: PieceRef | null;
};

export type Pending = { playerId: string; steps: number; total: number | null };
export type GrinchPick = { playerId: string; since: number };

export type Quiz = {
  /** The seq of the joke event that started it. */
  id: number;
  joke: number;
  /** order[i] is which line shows as choice i: 0 is the real punchline, 1 and 2 are fakes. */
  order: number[];
  endsAt: number;
  answers: Record<string, number>;
};

export type Reveal = { id: number; q: string; a: string; winners: (PieceRef & { moved: boolean })[]; at: number };

/** A mischievous elf strike. The move is already applied; screens play it out until `endsAt`. */
export type ElfStrike = {
  id: number;
  at: number;
  endsAt: number;
  target: PieceRef;
  from: number;
  to: number;
  /** Squares moved: positive is forward, negative is back. */
  delta: number;
  /** Player ids the spotlight visits during the shuffle, ending on the target. */
  shuffle: string[];
  text: string;
};

export type BoardStats = {
  biggestBust: (PieceRef & { total: number }) | null;
  steals: Record<string, PieceRef & { count: number }>;
};

export type BoardState = {
  v: 1;
  revision: number;
  /** Goes up on every turn action. Clicks send the step they saw, so a double click or a race is refused. */
  step: number;
  phase: "playing" | "won";
  players: BoardPlayer[];
  /** Index into players of whoever rolls next. */
  turn: number;
  /** A player waiting at a fork to pick a path. */
  pending: Pending | null;
  /** A player on a Grinch square picking who to steal from. */
  grinch: GrinchPick | null;
  /** Push your luck: the running total for `turnOwner` this turn. */
  turnTotal: number;
  turnRolls: number[];
  turnOwner: string | null;
  last: BoardEvent | null;
  winnerId: string | null;
  /** Counts joke landings this game; every 3rd one is a punchline guess. */
  jokeCursor: number;
  /**
   * Jokes not told yet this game, in shuffled order (indexes into JOKES). The next joke is the
   * first one. When it runs out it is reshuffled, so no joke repeats until all of them are told.
   */
  jokeDeck: number[];
  missCursor: number;
  seq: number;
  quiz: Quiz | null;
  reveal: Reveal | null;
  stats: BoardStats;
  /** Counts every time the turn passes, so the final round knows who has had their last turn. */
  turns: number;
  clockMinutes: number;
  /** Set on the first roll. The clock runs from there. */
  clockStart: number | null;
  /** When the clock runs out: players still owed their one last turn, in order, the current player first. */
  finalLeft: string[] | null;
  finalAt: number | null;
  /** When the current player's 20 seconds started. Set by every turn action once the clock runs. */
  turnSince: number | null;
  /** How the game ended: someone reached the North Pole, or the clock ran out and gifts decided it. */
  endReason: "pole" | "gifts" | null;
  endNote: string | null;
  /** While set, the elf is up to mischief: no turn actions, and the turn timer and game clock are paused. */
  elf: ElfStrike | null;
  elfCount: number;
  /** Turns until the elf strikes again. Null until the first turn passes. */
  elfCountdown: number | null;
};

const freshStats = (): BoardStats => ({ biggestBust: null, steals: {} });

export function freshBoard(): BoardState {
  return {
    v: 1,
    revision: 0,
    step: 0,
    phase: "playing",
    players: [],
    turn: 0,
    pending: null,
    grinch: null,
    turnTotal: 0,
    turnRolls: [],
    turnOwner: null,
    last: null,
    winnerId: null,
    jokeCursor: 0,
    jokeDeck: [],
    missCursor: 0,
    seq: 0,
    quiz: null,
    reveal: null,
    stats: freshStats(),
    turns: 0,
    clockMinutes: DEFAULT_CLOCK_MINUTES,
    clockStart: null,
    finalLeft: null,
    finalAt: null,
    endReason: null,
    endNote: null,
    turnSince: null,
    elf: null,
    elfCount: 0,
    elfCountdown: null,
  };
}

function passTurn(state: BoardState): { turn: number; turns: number } {
  return { turn: nextTurn(state), turns: (state.turns ?? 0) + 1 };
}

/** Lines for a Grinch with nobody to rob. They rotate. */
export const GRINCH_MISSES: readonly string[] = [
  "The Grinch checked every stocking. Empty. Even his heart grew a size out of pity.",
  "The Grinch went to steal a gift, but the shelves were bare. He left a one-star review.",
  "Nobody has a gift yet, so the Grinch stole a joke instead. This one.",
  "The Grinch found nothing to take. He says he is not grumpy, just gift-intolerant.",
  "No gifts to grab. The Grinch went home to sulk in his very small cave.",
];

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function normalizeName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(CONTROL_CHARS, "").trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

export function currentPlayer(state: BoardState): BoardPlayer | null {
  if (state.players.length === 0) return null;
  return state.players[state.turn % state.players.length] ?? null;
}

function bump(state: BoardState, patch: Partial<BoardState>): BoardState {
  return { ...state, ...patch, v: 1, revision: state.revision + 1 };
}

function findPlayer(state: BoardState, playerId: string): BoardPlayer {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new BoardError("You're not on the board. Join again.", 404);
  return player;
}

const ref = (p: { id: string; name: string; tree: string }): PieceRef => ({ id: p.id, name: p.name, tree: p.tree });

export function joinBoard(
  state: BoardState,
  input: { playerId: string; name: unknown; tree: unknown },
  now: number,
): BoardState {
  const existing = state.players.find((entry) => entry.id === input.playerId);
  if (existing) return state;
  const name = normalizeName(input.name);
  if (!name) throw new BoardError("Type your name first.");
  if (state.players.length >= MAX_PLAYERS) throw new BoardError("The board is full.", 409);
  const lower = name.toLowerCase();
  if (state.players.some((entry) => entry.name.toLowerCase() === lower)) {
    throw new BoardError("Someone already has that name. Add a letter to make it yours.", 409);
  }
  const tree = assignTree(input.tree, state.players.map((entry) => entry.tree));
  const player: BoardPlayer = { id: input.playerId, name, tree, pos: START, gifts: 0, route: null, joinedAt: now };
  return bump(state, { players: [...state.players, player] });
}

export type ActOptions = { byHost?: boolean; random?: () => number; now?: number; step?: unknown };

type Mover = {
  state: BoardState;
  player: BoardPlayer;
  /** Text in front of what happened, for example "Moved 7. " */
  lead: string;
  roll: number | null;
  total: number | null;
  byHost: boolean;
  now: number;
  random: () => number;
};

function event(m: Mover, kind: EventKind, text: string, extra: Partial<BoardEvent> = {}): BoardEvent {
  return {
    seq: m.state.seq + 1,
    at: m.now,
    playerId: m.player.id,
    name: m.player.name,
    tree: m.player.tree,
    roll: m.roll,
    total: m.total,
    kind,
    text,
    joke: null,
    byHost: m.byHost,
    via: null,
    bumped: [],
    victim: null,
    ...extra,
  };
}

function replacePlayer(state: BoardState, player: BoardPlayer): BoardState {
  return { ...state, players: state.players.map((entry) => (entry.id === player.id ? player : entry)) };
}

function nextTurn(state: BoardState): number {
  if (state.players.length === 0) return 0;
  return (state.turn + 1) % state.players.length;
}

const clearTurn = { turnTotal: 0, turnRolls: [] as number[], turnOwner: null };

/** Walk `steps` squares, stopping at a fork with no path picked yet. */
function walk(m: Mover, steps: number): BoardState {
  const player = { ...m.player };
  let remaining = steps;
  while (remaining > 0 && player.pos !== FINISH) {
    const here = SPACES[player.pos];
    let nextIndex: number;
    if (here.kind === "fork") {
      if (!player.route) return askFork({ ...m, player }, remaining);
      nextIndex = here.next[player.route === "icy" ? 0 : 1];
      player.route = null;
    } else {
      nextIndex = here.next[0];
    }
    player.pos = nextIndex;
    remaining -= 1;
  }
  if (SPACES[player.pos].kind === "fork" && !player.route) return askFork({ ...m, player }, 0);
  return land({ ...m, player });
}

function askFork(m: Mover, steps: number): BoardState {
  const state = replacePlayer(m.state, m.player);
  return bump(state, {
    pending: { playerId: m.player.id, steps, total: m.total },
    last: event(m, "fork", `${m.lead}${m.player.name} reached a fork. Pick a path.`),
    seq: m.state.seq + 1,
  });
}

/** One square back along the path. Where two paths join, it goes back down the first one. */
function stepBack(pos: number): number {
  if (pos === START) return START;
  return previousOf(pos)[0] ?? START;
}

/** Everyone else on `pos` goes back 3 squares. Their new square does nothing, so bumps never chain. */
function bumpOthers(players: BoardPlayer[], moverId: string, pos: number): { players: BoardPlayer[]; bumped: PieceRef[] } {
  const kind = SPACES[pos].kind;
  if (kind === "start" || kind === "finish") return { players, bumped: [] };
  const bumped: PieceRef[] = [];
  const next = players.map((entry) => {
    if (entry.id === moverId || entry.pos !== pos) return entry;
    let back = entry.pos;
    for (let i = 0; i < BUMP_BACK; i += 1) back = stepBack(back);
    bumped.push(ref(entry));
    return { ...entry, pos: back, route: null };
  });
  return { players: next, bumped };
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Players the Grinch can rob: anyone else holding a gift. */
export function grinchTargets(state: BoardState, thiefId: string): BoardPlayer[] {
  return state.players.filter((entry) => entry.id !== thiefId && entry.gifts > 0);
}

/** A fresh shuffled deck of every joke. */
export function shuffledJokes(random: () => number): number[] {
  const deck = JOKES.map((_, i) => i);
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function shuffled(random: () => number): number[] {
  const order = [0, 1, 2];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Apply the square the player stopped on, then pass the turn (unless the Grinch is picking or someone won). */
function land(m: Mover): BoardState {
  let player = { ...m.player };
  const space = SPACES[player.pos];
  const lead = m.lead;

  if (space.kind === "finish") {
    if (player.gifts >= GIFTS_TO_FINISH) {
      const after = replacePlayer(m.state, player);
      return bump(after, {
        phase: "won",
        winnerId: player.id,
        endReason: "pole",
        endNote: null,
        finalLeft: null,
        pending: null,
        grinch: null,
        ...clearTurn,
        last: event(m, "win", `${lead}${player.name} made it to the North Pole with ${player.gifts} gifts and wins!`),
        seq: m.state.seq + 1,
      });
    }
    const need = GIFTS_TO_FINISH - player.gifts;
    player = { ...player, pos: LOOP_BACK, route: null };
    const after = replacePlayer(m.state, player);
    return bump(after, {
      pending: { playerId: player.id, steps: 0, total: m.total },
      last: event(
        { ...m, player },
        "loop",
        `${lead}${player.name} reached the North Pole but needs ${need} more ${need === 1 ? "gift" : "gifts"}. Loop back and pick a path.`,
      ),
      seq: m.state.seq + 1,
    });
  }

  let via: BoardEvent["via"] = null;
  let text = lead;
  if ((space.kind === "ladder" || space.kind === "slide") && space.to != null) {
    via = space.kind;
    player = { ...player, pos: space.to };
    text += space.kind === "ladder" ? `Candy-cane ladder! ${player.name} climbs up. ` : `Icy slide! ${player.name} slides back down. `;
  }

  // Bumps happen where the tree comes to rest, after any ladder or slide.
  const bumpedResult = bumpOthers(replacePlayer(m.state, player).players, player.id, player.pos);
  let state: BoardState = { ...m.state, players: bumpedResult.players };
  const bumped = bumpedResult.bumped;
  const bumpText = bumped.length ? ` ${player.name} bumped ${listNames(bumped.map((b) => b.name))} back ${BUMP_BACK}!` : "";
  const rest = SPACES[player.pos];
  let kind: EventKind = via ?? "move";
  let joke: BoardEvent["joke"] = null;
  let jokeCursor = state.jokeCursor;
  let jokeDeck = state.jokeDeck;
  let missCursor = state.missCursor;
  let quiz = state.quiz;
  let reveal = state.reveal;

  if (rest.kind === "grinch") {
    const targets = grinchTargets(state, player.id);
    if (targets.length > 0) {
      state = replacePlayer(state, player);
      return bump(state, {
        pending: null,
        grinch: { playerId: player.id, since: m.now },
        ...clearTurn,
        last: event(m, "grinch", `${text}Grinch!${bumpText} ${player.name} picks someone to steal a gift from.`.replace(/\s+/g, " ").trim(), {
          via,
          bumped,
        }),
        seq: m.state.seq + 1,
      });
    }
    kind = "grinch-miss";
    text += `Grinch!${bumpText} ${GRINCH_MISSES[missCursor % GRINCH_MISSES.length]}`;
    missCursor += 1;
  } else if (via) {
    text = `${text.trim()}${bumpText}`;
  } else if (rest.kind === "gift") {
    player = { ...player, gifts: player.gifts + 1 };
    const count = Math.min(player.gifts, GIFTS_TO_FINISH);
    kind = "gift";
    text += `${player.name} found a gift! That is ${count} of ${GIFTS_TO_FINISH}.${bumpText}`;
  } else if (rest.kind === "joke") {
    // Draw from this game's deck; reshuffle once every joke has been told.
    const deck = jokeDeck.length > 0 ? jokeDeck : shuffledJokes(m.random);
    const index = deck[0];
    jokeDeck = deck.slice(1);
    const picked = JOKES[index];
    const guess = jokeCursor % QUIZ_EVERY === QUIZ_EVERY - 1;
    jokeCursor += 1;
    kind = "joke";
    joke = { q: picked.q, a: picked.a };
    if (!guess) {
      text += `${player.name} landed on a joke.${bumpText}`;
    } else {
    text += `${player.name} landed on a joke. Pick the punchline!${bumpText}`;
    // A new joke closes any guess still open, so two never overlap.
    const closed = settleQuiz({ ...state, players: state.players }, m.now);
    state = { ...state, players: closed.players };
    reveal = closed.reveal;
    // The punchline guess runs beside the turns. Nobody waits for it.
    quiz = { id: m.state.seq + 1, joke: index, order: shuffled(m.random), endsAt: m.now + QUIZ_MS, answers: {} };
    // The bonus move may have moved this player's own tree, so read it again.
    const fresh = state.players.find((entry) => entry.id === player.id);
    if (fresh) player = { ...player, pos: fresh.pos };
    }
  } else if (rest.kind === "fork" && player.route) {
    const path = player.route === "icy" ? "the icy shortcut" : "the cozy path";
    text += `${player.name} will take ${path}.${bumpText}`;
  } else {
    text += `${player.name} moves along.${bumpText}`;
  }

  const after = replacePlayer(state, player);
  return bump(after, {
    pending: null,
    grinch: null,
    ...clearTurn,
    last: event(m, kind, text.trim(), { joke, via, bumped }),
    jokeCursor,
    jokeDeck,
    missCursor,
    quiz,
    reveal,
    seq: m.state.seq + 1,
    ...passTurn(after),
  });
}

export function rollDie(random: () => number = Math.random): number {
  return Math.min(6, Math.max(1, Math.floor(random() * 6) + 1));
}

/** Refuse a click made on an old screen: a double click, or two people clicking at once. */
function checkStep(state: BoardState, expected: unknown) {
  if (expected === undefined || expected === null) return;
  if (typeof expected !== "number" || expected !== state.step) {
    throw new BoardError("The board just changed. Look again, then click.", 409);
  }
}

function turnAction(
  state: BoardState,
  expected: unknown,
  run: () => BoardState,
  now = Date.now(),
  random: () => number = Math.random,
): BoardState {
  if (state.elf) throw new BoardError("The elf is up to mischief. Hang on a second!", 409);
  checkStep(state, expected);
  const next = run();
  // Every turn action restarts the 20 seconds, once the game clock is running.
  const timed = next.clockStart != null ? { ...next, turnSince: now } : next;
  return maybeElf(state, settleFinal(state, { ...timed, step: state.step + 1 }, now), now, random);
}

function elfGap(random: () => number): number {
  return ELF_MIN_GAP + Math.min(ELF_MAX_GAP - ELF_MIN_GAP, Math.floor(random() * (ELF_MAX_GAP - ELF_MIN_GAP + 1)));
}

/** One square forward for the elf. It never enters the North Pole; at a fork it takes the picked path, or the cozy one. */
function elfStepForward(pos: number, route: Route | null): number {
  const here = SPACES[pos];
  if (!here.next.length) return pos;
  const nextIndex = here.kind === "fork" ? here.next[route === "icy" ? 0 : here.next.length - 1] : here.next[0];
  return nextIndex === FINISH ? pos : nextIndex;
}

function elfWalk(pos: number, route: Route | null, size: number, forward: boolean): number[] {
  const path: number[] = [];
  let at = pos;
  for (let i = 0; i < size; i += 1) {
    const next = forward ? elfStepForward(at, route) : stepBack(at);
    if (next === at) break;
    at = next;
    path.push(at);
  }
  return path;
}

/**
 * Between turns only: after a turn passes, count down and maybe let the elf strike. It moves one
 * random player 1 to 3 squares forward or back. The square it lands on does nothing.
 */
function maybeElf(before: BoardState, after: BoardState, now: number, random: () => number): BoardState {
  const passed = (after.turns ?? 0) - (before.turns ?? 0);
  if (passed <= 0) return after;
  if (
    after.phase !== "playing" ||
    after.pending ||
    after.grinch ||
    after.finalLeft ||
    after.elf ||
    after.clockStart == null ||
    after.players.length < 2 ||
    (after.elfCount ?? 0) >= ELF_MAX_PER_GAME
  ) {
    return after;
  }
  const countdown = (after.elfCountdown ?? elfGap(random)) - passed;
  if (countdown > 0) return { ...after, elfCountdown: countdown };

  const players = after.players;
  const target = players[Math.min(players.length - 1, Math.floor(random() * players.length))];
  const size = 1 + Math.min(2, Math.floor(random() * 3));
  let forward = target.pos === START ? true : random() < 0.5;
  let path = elfWalk(target.pos, target.route, size, forward);
  if (path.length === 0) {
    // Stuck at the start or at the North Pole gate: the elf shoves the other way.
    forward = !forward;
    path = elfWalk(target.pos, target.route, size, forward);
  }
  const to = path.length ? path[path.length - 1] : target.pos;
  const moved = path.length;
  const text =
    moved === 0
      ? `The elf tried to yeet ${target.name}, but tripped over its own shoes!`
      : `The elf yeeted ${target.name} ${forward ? "forward" : "back"} ${moved}!`;
  // The spotlight visits a few other trees, then lands on the target.
  const others = players.filter((entry) => entry.id !== target.id).map((entry) => entry.id);
  const shuffle: string[] = [];
  for (let i = 0; i < Math.min(others.length, 6); i += 1) shuffle.push(others[Math.floor(random() * others.length)]);
  shuffle.push(target.id);
  const strike: ElfStrike = {
    id: after.seq + 1,
    at: now,
    endsAt: now + ELF_MS,
    target: ref(target),
    from: target.pos,
    to,
    delta: forward ? moved : -moved,
    shuffle,
    text,
  };
  // The landing square does nothing: no gift, Grinch, joke, slide or bump.
  const moverPlayer: BoardPlayer = { ...target, pos: to, route: to === target.pos ? target.route : null };
  return {
    ...replacePlayer(after, moverPlayer),
    revision: after.revision + 1,
    elf: strike,
    elfCount: (after.elfCount ?? 0) + 1,
    elfCountdown: elfGap(random),
  };
}

/** The elf is done: the game clock and the turn timer pick up where they froze, so no time is lost. */
function settleElf(state: BoardState, now: number): BoardState {
  const elf = state.elf;
  if (!elf) return state;
  const paused = Math.max(0, Math.min(now, elf.endsAt) - elf.at);
  const player = state.players.find((entry) => entry.id === elf.target.id);
  const m: Mover = {
    state,
    player: player ?? { id: elf.target.id, name: elf.target.name, tree: elf.target.tree, pos: elf.to, gifts: 0, route: null, joinedAt: 0 },
    lead: "",
    roll: null,
    total: null,
    byHost: false,
    now: elf.at + ELF_SHUFFLE_MS,
    random: Math.random,
  };
  return bump(state, {
    elf: null,
    clockStart: state.clockStart != null ? state.clockStart + paused : null,
    turnSince: state.turnSince != null ? state.turnSince + paused : null,
    last: event(m, "elf", elf.text),
    seq: state.seq + 1,
  });
}


/** Squares left to the North Pole by the shortest way, for the time's-up tiebreak. */
function stepsLeft(player: BoardPlayer): number {
  return STEPS_TO_FINISH[player.pos] ?? 99;
}

/** The clock ran out: everyone gets one last turn, starting with whoever is playing now. */
function startFinal(state: BoardState, now: number): BoardState {
  const n = state.players.length;
  const start = n ? state.turn % n : 0;
  const order = Array.from({ length: n }, (_, i) => state.players[(start + i) % n].id);
  return bump(state, { finalLeft: order, finalAt: now });
}

/** During the final round, cross off whoever just finished a turn. When nobody is left, most gifts wins. */
function settleFinal(before: BoardState, after: BoardState, now: number): BoardState {
  if (!after.finalLeft || after.phase === "won") return after;
  const present = new Set(after.players.map((entry) => entry.id));
  let left = after.finalLeft.filter((id) => present.has(id));
  if ((after.turns ?? 0) > (before.turns ?? 0)) {
    const done = currentPlayer(before)?.id;
    left = left.filter((id) => id !== done);
  }
  if (left.length > 0 || after.players.length === 0) return left.length === after.finalLeft.length ? after : { ...after, finalLeft: left };
  return endOnGifts({ ...after, finalLeft: [] }, now);
}

function endOnGifts(state: BoardState, now: number): BoardState {
  const order = new Map(state.players.map((entry, i) => [entry.id, i]));
  const ranked = [...state.players].sort(
    (a, b) => b.gifts - a.gifts || stepsLeft(a) - stepsLeft(b) || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
  );
  const winner = ranked[0];
  const tied = ranked.filter((entry) => entry.gifts === winner.gifts);
  const gifts = `${winner.gifts} ${winner.gifts === 1 ? "gift" : "gifts"}`;
  const note =
    tied.length > 1
      ? `Nobody reached the North Pole. ${tied.length} players had ${gifts}; ${winner.name} was furthest along.`
      : `Nobody reached the North Pole. ${winner.name} had ${gifts}, the most of anyone.`;
  const m: Mover = { state, player: winner, lead: "", roll: null, total: null, byHost: false, now, random: Math.random };
  return bump(state, {
    phase: "won",
    winnerId: winner.id,
    endReason: "gifts",
    endNote: note,
    pending: null,
    grinch: null,
    ...clearTurn,
    finalLeft: null,
    last: event(m, "win", `Time's up! ${winner.name} wins with ${gifts}.`),
    seq: state.seq + 1,
  });
}

/** Change the clock before the game starts. */
export function setClock(state: BoardState, minutes: unknown): BoardState {
  if (state.clockStart != null) throw new BoardError("The clock already started. Change it after Play again.", 409);
  const value = typeof minutes === "number" ? Math.round(minutes) : Number.NaN;
  if (!Number.isFinite(value) || value < MIN_CLOCK_MINUTES || value > MAX_CLOCK_MINUTES) {
    throw new BoardError(`Pick between ${MIN_CLOCK_MINUTES} and ${MAX_CLOCK_MINUTES} minutes.`);
  }
  return bump(state, { clockMinutes: value });
}

export function clockEndsAt(state: BoardState): number | null {
  return state.clockStart == null ? null : state.clockStart + state.clockMinutes * 60_000;
}

function assertTurn(state: BoardState, playerId: string): BoardPlayer {
  if (state.phase === "won") throw new BoardError("This game is over. The host can start a new one.", 409);
  const player = findPlayer(state, playerId);
  if (state.pending) throw new BoardError("Waiting for a path to be picked at the fork.", 409);
  if (state.grinch) throw new BoardError("Waiting for the Grinch to pick.", 409);
  if (state.elf) throw new BoardError("The elf is up to mischief. Hang on a second!", 409);
  const current = currentPlayer(state);
  if (!current || current.id !== player.id) throw new BoardError("It's not your turn yet.", 409);
  return player;
}

/** Running total for the current player (0 if the stored total belongs to someone who already left). */
export function turnTotalFor(state: BoardState, playerId: string | null): number {
  return playerId && state.turnOwner === playerId ? state.turnTotal : 0;
}

/** Push your luck: roll once. A 1 loses the whole turn total and ends the turn. Nothing moves yet. */
export function roll(input: BoardState, playerId: string, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  // The clock starts on the first roll of the game.
  const state = input.clockStart == null && input.phase === "playing" ? { ...input, clockStart: now } : input;
  return turnAction(state, options.step, () => {
    const player = assertTurn(state, playerId);
    const value = rollDie(options.random);
    const total = turnTotalFor(state, player.id);
    const m: Mover = {
      state,
      player,
      lead: "",
      roll: value,
      total: null,
      byHost: Boolean(options.byHost),
      now,
      random: options.random ?? Math.random,
    };
    if (value === 1) {
      const best = state.stats.biggestBust;
      const stats =
        total > 0 && (!best || total > best.total) ? { ...state.stats, biggestBust: { ...ref(player), total } } : state.stats;
      const text =
        total > 0 ? `Rolled a 1. Snowed in! ${player.name} loses ${total} and stays put.` : `Rolled a 1. Snowed in! ${player.name} stays put.`;
      return bump(state, {
        ...clearTurn,
        stats,
        ...passTurn(state),
        last: event({ ...m, total }, "bust", text),
        seq: state.seq + 1,
      });
    }
    const sum = total + value;
    return bump(state, {
      turnTotal: sum,
      turnRolls: [...(state.turnOwner === player.id ? state.turnRolls : []), value],
      turnOwner: player.id,
      last: event({ ...m, total: sum }, "roll", `Rolled a ${value}. ${player.name} has ${sum} so far. Roll again or stop?`),
      seq: state.seq + 1,
    });
  }, now, options.random);
}

/** Push your luck: bank the total and move that many squares. */
export function stop(state: BoardState, playerId: string, options: ActOptions = {}): BoardState {
  return turnAction(state, options.step, () => {
    const player = assertTurn(state, playerId);
    const total = turnTotalFor(state, player.id);
    if (total <= 0) throw new BoardError("Roll first.", 409);
    const cleared = { ...state, ...clearTurn };
    return walk(
      {
        state: cleared,
        player,
        lead: `Moved ${total}. `,
        roll: null,
        total,
        byHost: Boolean(options.byHost),
        now: options.now ?? Date.now(),
        random: options.random ?? Math.random,
      },
      total,
    );
  }, options.now ?? Date.now(), options.random);
}

export function chooseRoute(state: BoardState, playerId: string, route: unknown, options: ActOptions = {}): BoardState {
  return turnAction(state, options.step, () => {
    if (route !== "icy" && route !== "cozy") throw new BoardError("Pick the icy shortcut or the cozy path.");
    const pending = state.pending;
    if (!pending || pending.playerId !== playerId) throw new BoardError("There is no fork to pick right now.", 409);
    const picked: Route = route === "icy" ? "icy" : "cozy";
    const player: BoardPlayer = { ...findPlayer(state, playerId), route: picked };
    const cleared = { ...state, pending: null };
    return walk(
      {
        state: cleared,
        player,
        lead: pending.total ? `Moved ${pending.total}. ` : "",
        roll: null,
        total: pending.total,
        byHost: Boolean(options.byHost),
        now: options.now ?? Date.now(),
        random: options.random ?? Math.random,
      },
      pending.steps,
    );
  }, options.now ?? Date.now(), options.random);
}

function doSteal(state: BoardState, victimId: string, now: number, how: "player" | "host" | "auto"): BoardState {
  const pick = state.grinch;
  if (!pick) throw new BoardError("The Grinch is not picking right now.", 409);
  const thief = findPlayer(state, pick.playerId);
  const victim = state.players.find((entry) => entry.id === victimId);
  if (!victim) throw new BoardError("That player left. Pick someone else.", 409);
  if (victim.id === thief.id) throw new BoardError("The Grinch can't steal from itself.");
  if (victim.gifts < 1) throw new BoardError("Pick someone who has a gift.", 409);
  const before = thief.gifts;
  const players = state.players.map((entry) => {
    if (entry.id === thief.id) return { ...entry, gifts: entry.gifts + 1 };
    if (entry.id === victim.id) return { ...entry, gifts: entry.gifts - 1 };
    return entry;
  });
  const prior = state.stats.steals[thief.id]?.count ?? 0;
  const stats: BoardStats = {
    ...state.stats,
    steals: { ...state.stats.steals, [thief.id]: { ...ref(thief), count: prior + 1 } },
  };
  let text = `${how === "auto" ? "Time's up! " : ""}${thief.name}'s Grinch stole a gift from ${victim.name}!`;
  if (before < GIFTS_TO_FINISH && before + 1 >= GIFTS_TO_FINISH) text += ` ${thief.name} has ${GIFTS_TO_FINISH} gifts. Off to the North Pole!`;
  const m: Mover = { state, player: thief, lead: "", roll: null, total: null, byHost: how !== "player", now, random: Math.random };
  return bump(
    { ...state, players },
    {
      grinch: null,
      stats,
      ...passTurn(state),
      last: event(m, "steal", text, { victim: ref(victim) }),
      seq: state.seq + 1,
    },
  );
}

export function steal(state: BoardState, thiefId: string, victimId: unknown, options: ActOptions = {}): BoardState {
  return turnAction(state, options.step, () => {
    if (!state.grinch || state.grinch.playerId !== thiefId) throw new BoardError("The Grinch is not picking right now.", 409);
    if (typeof victimId !== "string") throw new BoardError("Pick someone to steal from.");
    return doSteal(state, victimId, options.now ?? Date.now(), options.byHost ? "host" : "player");
  }, options.now ?? Date.now(), options.random);
}

/** When the pick times out: take from whoever has the most gifts, nearest in turn order on a tie. */
function autoVictim(state: BoardState, thiefId: string): BoardPlayer | null {
  const targets = grinchTargets(state, thiefId);
  if (targets.length === 0) return null;
  const order = (id: string) => {
    const i = state.players.findIndex((entry) => entry.id === id);
    const t = state.players.findIndex((entry) => entry.id === thiefId);
    return (i - t + state.players.length) % state.players.length;
  };
  return [...targets].sort((a, b) => b.gifts - a.gifts || order(a.id) - order(b.id))[0];
}

/** The Grinch has nobody left to rob (they left or lost their gifts): tell a miss line and pass the turn. */
function grinchMiss(state: BoardState, now: number, lead: string): BoardState {
  const pick = state.grinch;
  const thief = pick ? state.players.find((entry) => entry.id === pick.playerId) : null;
  if (!thief) return { ...state, grinch: null };
  const m: Mover = { state, player: thief, lead, roll: null, total: null, byHost: true, now, random: Math.random };
  return bump(state, {
    grinch: null,
    ...passTurn(state),
    missCursor: state.missCursor + 1,
    last: event(m, "grinch-miss", `${lead}${GRINCH_MISSES[state.missCursor % GRINCH_MISSES.length]}`),
    seq: state.seq + 1,
  });
}

/** Close the punchline guess: everyone right moves 1 square, ignoring what that square does. */
export function settleQuiz(state: BoardState, now: number): BoardState {
  const quiz = state.quiz;
  if (!quiz) return state;
  const joke = JOKES[quiz.joke % JOKES.length];
  const right = quiz.order.indexOf(0);
  const winners: Reveal["winners"] = [];
  const players = state.players.map((entry) => {
    if (quiz.answers[entry.id] !== right) return entry;
    const here = SPACES[entry.pos];
    // No bonus step out of a fork (you still have to pick) or into the North Pole (that needs a real move).
    const target = here.kind === "fork" || here.next.length === 0 ? null : here.next[0];
    const moves = target != null && target !== FINISH;
    winners.push({ ...ref(entry), moved: moves });
    return moves && target != null ? { ...entry, pos: target } : entry;
  });
  return bump(state, {
    players,
    quiz: null,
    reveal: { id: quiz.id, q: joke.q, a: joke.a, winners, at: now },
  });
}

export function answerQuiz(state: BoardState, playerId: string, choice: unknown, now: number): BoardState {
  const quiz = state.quiz;
  if (!quiz || now >= quiz.endsAt) throw new BoardError("Too late. The answer is on the big screen.", 409);
  findPlayer(state, playerId);
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice > 2) {
    throw new BoardError("Pick one of the three punchlines.");
  }
  if (quiz.answers[playerId] !== undefined) throw new BoardError("You already picked.", 409);
  const next = bump(state, { quiz: { ...quiz, answers: { ...quiz.answers, [playerId]: choice } } });
  const everyone = next.players.every((entry) => next.quiz?.answers[entry.id] !== undefined);
  return everyone ? settleQuiz(next, now) : next;
}

/** Timers run on the server: a turn after 20 seconds, a punchline guess after 10, a Grinch pick after 30, and the game clock. */
/** When the current player runs out of time, or null when no turn timer is running. */
export function turnDeadline(state: BoardState): number | null {
  if (state.phase !== "playing" || state.grinch || state.elf || state.turnSince == null || state.clockStart == null) return null;
  if (state.players.length === 0) return null;
  return state.turnSince + TURN_MS;
}

/** Out of time: a fork takes the cozy path, a total is banked with Stop, no rolls at all is a skip. */
function autoTurn(state: BoardState, now: number): BoardState {
  const current = currentPlayer(state);
  if (!current) return state;
  const options: ActOptions = { byHost: true, now, random: Math.random };
  let next: BoardState;
  if (state.pending) {
    next = chooseRoute(state, state.pending.playerId, "cozy", options);
  } else if (turnTotalFor(state, current.id) > 0) {
    next = stop(state, current.id, options);
  } else {
    next = skipTurn(state, options);
    return next.last ? { ...next, last: { ...next.last, text: `${current.name} ran out of time. No move this turn.` } } : next;
  }
  return next.last ? { ...next, last: { ...next.last, text: `Out of time, so ${current.name} stops. ${next.last.text}` } } : next;
}

export function needsTick(state: BoardState, now: number): boolean {
  const ends = clockEndsAt(state);
  const deadline = turnDeadline(state);
  return Boolean(
    (deadline != null && now >= deadline) ||
    (state.elf && now >= state.elf.endsAt) ||
    (state.quiz && now >= state.quiz.endsAt) ||
      (state.grinch && now >= state.grinch.since + GRINCH_PICK_MS) ||
      (state.phase === "playing" && !state.elf && !state.finalLeft && ends != null && now >= ends && state.players.length > 0),
  );
}

export function tick(state: BoardState, now: number): BoardState {
  let next = state;
  if (next.quiz && now >= next.quiz.endsAt) next = settleQuiz(next, now);
  if (next.elf) {
    // While the elf plays out, nothing else on the clock moves.
    if (now < next.elf.endsAt) return next;
    return settleElf(next, now);
  }
  const ends = clockEndsAt(next);
  if (next.phase === "playing" && !next.finalLeft && ends != null && now >= ends && next.players.length > 0) {
    next = startFinal(next, now);
  }
  if (next.grinch && now >= next.grinch.since + GRINCH_PICK_MS) {
    const before = next;
    const victim = autoVictim(next, next.grinch.playerId);
    next = victim ? doSteal(next, victim.id, now, "auto") : grinchMiss(next, now, "");
    next = maybeElf(before, settleFinal(before, { ...next, step: next.step + 1, turnSince: now }, now), now, Math.random);
    if (next.elf) return next;
  }
  // At most one timed-out action per look, so each one shows on the screens.
  const deadline = turnDeadline(next);
  if (deadline != null && now >= deadline) next = autoTurn(next, now);
  return next;
}

export function skipTurn(state: BoardState, options: ActOptions = {}): BoardState {
  return turnAction(state, options.step, () => {
    const current = currentPlayer(state);
    if (!current || state.phase === "won") throw new BoardError("There is no turn to skip.", 409);
    const m: Mover = { state, player: current, lead: "", roll: null, total: null, byHost: true, now: options.now ?? Date.now(), random: Math.random };
    return bump(state, {
      pending: null,
      grinch: null,
      ...clearTurn,
      ...passTurn(state),
      last: event(m, "skip", `${current.name}'s turn was skipped.`),
      seq: state.seq + 1,
    });
  }, options.now ?? Date.now(), options.random);
}

export function removePlayer(state: BoardState, playerId: string, now = Date.now()): BoardState {
  const index = state.players.findIndex((entry) => entry.id === playerId);
  if (index < 0) throw new BoardError("That player already left.", 404);
  const players = state.players.filter((entry) => entry.id !== playerId);
  let turn = state.turn % Math.max(1, state.players.length);
  if (index < turn) turn -= 1;
  if (players.length === 0) turn = 0;
  else turn %= players.length;
  const answers = state.quiz ? { ...state.quiz.answers } : null;
  if (answers) delete answers[playerId];
  let next = bump(state, {
    players,
    turn,
    step: state.step + 1,
    pending: state.pending?.playerId === playerId ? null : state.pending,
    grinch: state.grinch?.playerId === playerId ? null : state.grinch,
    ...(state.turnOwner === playerId ? clearTurn : {}),
    quiz: state.quiz && answers ? { ...state.quiz, answers } : state.quiz,
    winnerId: state.winnerId === playerId ? null : state.winnerId,
    phase: state.winnerId === playerId ? "playing" : state.phase,
    // Whoever is up now gets their full 20 seconds.
    turnSince: state.clockStart != null && currentPlayer(state)?.id === playerId ? now : state.turnSince,
  });
  // The Grinch's last possible victim left: nobody to rob, so the turn moves on.
  if (next.grinch && grinchTargets(next, next.grinch.playerId).length === 0) {
    next = grinchMiss(next, now, "Nobody left to rob. ");
  }
  return settleFinal(state, next, now);
}

/** Same players, everyone back to the start. */
export function restart(state: BoardState): BoardState {
  return bump(state, {
    phase: "playing",
    step: state.step + 1,
    players: state.players.map((entry) => ({ ...entry, pos: START, gifts: 0, route: null })),
    turn: 0,
    pending: null,
    grinch: null,
    ...clearTurn,
    last: null,
    winnerId: null,
    quiz: null,
    reveal: null,
    jokeCursor: 0,
    jokeDeck: [],
    stats: freshStats(),
    clockStart: null,
    finalLeft: null,
    finalAt: null,
    endReason: null,
    endNote: null,
    elf: null,
    elfCount: 0,
    elfCountdown: null,
  });
}

/** Empty board, nobody on it. */
export function clearBoard(state: BoardState): BoardState {
  return { ...freshBoard(), revision: state.revision + 1, step: state.step + 1, seq: state.seq, clockMinutes: state.clockMinutes ?? DEFAULT_CLOCK_MINUTES };
}

export type HostAction = (
  | { action: "roll" }
  | { action: "stop" }
  | { action: "choose"; route: Route }
  | { action: "steal"; victimId: string }
  | { action: "skip" }
  | { action: "remove"; playerId: string }
  | { action: "clock"; minutes: number }
  | { action: "restart" }
  | { action: "clear" }
) & { step?: number };

export function parseHostAction(body: Record<string, unknown>): HostAction {
  const step = typeof body.step === "number" ? { step: body.step } : {};
  switch (body.action) {
    case "roll":
    case "stop":
    case "skip":
    case "restart":
    case "clear":
      return { action: body.action, ...step };
    case "choose":
      if (body.route !== "icy" && body.route !== "cozy") throw new BoardError("Pick the icy shortcut or the cozy path.");
      return { action: "choose", route: body.route, ...step };
    case "steal":
      if (typeof body.victimId !== "string") throw new BoardError("Pick someone to steal from.");
      return { action: "steal", victimId: body.victimId, ...step };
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

export function applyHost(state: BoardState, action: HostAction, options: { random?: () => number; now?: number } = {}): BoardState {
  const opts: ActOptions = { byHost: true, random: options.random, now: options.now, step: action.step };
  switch (action.action) {
    case "roll":
    case "stop": {
      const current = currentPlayer(state);
      if (!current) throw new BoardError("Nobody is on the board yet.", 409);
      return action.action === "roll" ? roll(state, current.id, opts) : stop(state, current.id, opts);
    }
    case "choose": {
      if (!state.pending) throw new BoardError("There is no fork to pick right now.", 409);
      return chooseRoute(state, state.pending.playerId, action.route, opts);
    }
    case "steal": {
      if (!state.grinch) throw new BoardError("The Grinch is not picking right now.", 409);
      return steal(state, state.grinch.playerId, action.victimId, opts);
    }
    case "skip":
      return skipTurn(state, opts);
    case "remove":
      return removePlayer(state, action.playerId, options.now);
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
  const record = value as Partial<BoardState>;
  return (
    record.v === 1 &&
    typeof record.revision === "number" &&
    (record.phase === "playing" || record.phase === "won") &&
    Array.isArray(record.players) &&
    record.players.every(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        typeof entry.name === "string" &&
        isKnownTree(entry.tree) &&
        typeof entry.pos === "number" &&
        entry.pos >= 0 &&
        entry.pos < SPACES.length,
    ) &&
    typeof record.turn === "number" &&
    typeof record.jokeCursor === "number" &&
    typeof record.seq === "number"
  );
}

/** Read a stored board, filling in fields an older save did not have. */
export function loadBoard(raw: unknown): BoardState {
  if (raw == null || !isBoardState(raw)) return freshBoard();
  const base = freshBoard();
  const stored = raw as Partial<BoardState>;
  return {
    ...base,
    ...stored,
    step: typeof stored.step === "number" ? stored.step : 0,
    turnRolls: Array.isArray(stored.turnRolls) ? stored.turnRolls : [],
    jokeDeck: Array.isArray(stored.jokeDeck) ? stored.jokeDeck.filter((i) => Number.isInteger(i) && i >= 0 && i < JOKES.length) : [],
    turns: typeof stored.turns === "number" ? stored.turns : 0,
    clockMinutes: typeof stored.clockMinutes === "number" ? stored.clockMinutes : DEFAULT_CLOCK_MINUTES,
    stats: stored.stats && typeof stored.stats === "object" ? { ...freshStats(), ...stored.stats } : freshStats(),
    // An old fork wait used `roll`; keep it working.
    pending: stored.pending ? { playerId: stored.pending.playerId, steps: stored.pending.steps, total: stored.pending.total ?? null } : null,
  } as BoardState;
}

export type BoardStatsView = {
  biggestBust: (PieceRef & { total: number }) | null;
  grinchiest: (PieceRef & { count: number }) | null;
};

/** What every screen sees. Player ids are included so the host can act on a row. Quiz answers stay hidden. */
export type BoardView = {
  revision: number;
  step: number;
  /** Server clock, so countdowns and pop-ups line up on every screen. */
  now: number;
  phase: BoardState["phase"];
  players: (Omit<BoardPlayer, "route" | "joinedAt"> & { treeLabel: string })[];
  turnId: string | null;
  turnName: string | null;
  turnTotal: number;
  turnRolls: number[];
  pending: Pending | null;
  grinch: { playerId: string; deadline: number; targets: (PieceRef & { gifts: number })[] } | null;
  quiz: { id: number; q: string; choices: string[]; endsAt: number; answered: string[]; mine: number | null } | null;
  reveal: Reveal | null;
  last: BoardEvent | null;
  winnerId: string | null;
  stats: BoardStatsView;
  clock: { minutes: number; startedAt: number | null; endsAt: number | null };
  /** When the current player's 20 seconds run out. */
  turnDeadline: number | null;
  /** Names still owed their last turn once the clock has run out. */
  finalLeft: string[] | null;
  finalAt: number | null;
  endReason: BoardState["endReason"];
  endNote: string | null;
  takenTrees: string[];
  you: string | null;
  /** The mischievous elf, while it plays out. Clocks above are frozen until it ends. */
  elf: ElfStrike | null;
};

export function boardView(state: BoardState, youId: string | null, now = Date.now()): BoardView {
  const current = currentPlayer(state);
  const you = youId && state.players.some((entry) => entry.id === youId) ? youId : null;
  const quiz = state.quiz;
  const joke = quiz ? JOKES[quiz.joke % JOKES.length] : null;
  const lines = joke ? [joke.a, joke.fakes[0], joke.fakes[1]] : [];
  // While the elf plays out, countdowns hold still: show what was left when it struck.
  const elf = state.elf && now < state.elf.endsAt ? state.elf : null;
  const frozenEnd = (end: number | null): number | null => (end == null || !elf ? end : now + Math.max(0, end - elf.at));
  let last = state.last;
  if (quiz && last?.joke) last = { ...last, joke: { q: last.joke.q, a: "" } };
  const steals = Object.values(state.stats.steals ?? {});
  const grinchiest = steals.length ? [...steals].sort((a, b) => b.count - a.count)[0] : null;
  return {
    revision: state.revision,
    step: state.step,
    now,
    phase: state.phase,
    players: state.players.map((entry) => ({
      id: entry.id,
      name: entry.name,
      tree: entry.tree,
      treeLabel: treeById(entry.tree).label,
      pos: entry.pos,
      gifts: entry.gifts,
    })),
    turnId: state.phase === "won" ? null : (current?.id ?? null),
    turnName: state.phase === "won" ? null : (current?.name ?? null),
    turnTotal: turnTotalFor(state, current?.id ?? null),
    turnRolls: current && state.turnOwner === current.id ? state.turnRolls : [],
    pending: state.pending,
    grinch: state.grinch
      ? {
          playerId: state.grinch.playerId,
          deadline: state.grinch.since + GRINCH_PICK_MS,
          targets: grinchTargets(state, state.grinch.playerId).map((entry) => ({ ...ref(entry), gifts: entry.gifts })),
        }
      : null,
    quiz:
      quiz && joke
        ? {
            id: quiz.id,
            q: joke.q,
            choices: quiz.order.map((i) => lines[i]),
            endsAt: quiz.endsAt,
            answered: Object.keys(quiz.answers),
            mine: you && quiz.answers[you] !== undefined ? quiz.answers[you] : null,
          }
        : null,
    reveal: state.reveal,
    last,
    winnerId: state.winnerId,
    stats: { biggestBust: state.stats.biggestBust, grinchiest },
    clock: { minutes: state.clockMinutes, startedAt: state.clockStart, endsAt: frozenEnd(clockEndsAt(state)) },
    turnDeadline: elf ? frozenEnd(state.turnSince != null ? state.turnSince + TURN_MS : null) : turnDeadline(state),
    finalLeft: state.finalLeft
      ? state.finalLeft.map((id) => state.players.find((entry) => entry.id === id)?.name ?? "").filter(Boolean)
      : null,
    finalAt: state.finalAt,
    endReason: state.endReason,
    endNote: state.endNote,
    takenTrees: state.players.map((entry) => entry.tree),
    you,
    elf,
  };
}

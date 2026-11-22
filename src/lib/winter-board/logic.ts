import { FINISH, GIFTS_TO_FINISH, JOKES, LOOP_BACK, SPACES, START, type Joke, type Route } from "./board";
import { assignTree, isKnownTree, treeById } from "./trees";

export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS = 16;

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

export type EventKind = "joke" | "gift" | "ladder" | "slide" | "fork" | "loop" | "win" | "move" | "skip";

export type BoardEvent = {
  seq: number;
  playerId: string;
  name: string;
  tree: string;
  roll: number | null;
  kind: EventKind;
  /** Short plain line, for example "Rolled a 4. Found a gift!" */
  text: string;
  joke: Joke | null;
  byHost: boolean;
};

export type Pending = { playerId: string; steps: number; roll: number | null };

export type BoardState = {
  v: 1;
  revision: number;
  phase: "playing" | "won";
  players: BoardPlayer[];
  /** Index into players of whoever rolls next. */
  turn: number;
  /** A player waiting at a fork to pick a path. */
  pending: Pending | null;
  last: BoardEvent | null;
  winnerId: string | null;
  jokeCursor: number;
  seq: number;
};

export function freshBoard(): BoardState {
  return {
    v: 1,
    revision: 0,
    phase: "playing",
    players: [],
    turn: 0,
    pending: null,
    last: null,
    winnerId: null,
    jokeCursor: 0,
    seq: 0,
  };
}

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

type Mover = { state: BoardState; player: BoardPlayer; roll: number | null; byHost: boolean };

function event(m: Mover, kind: EventKind, text: string, joke: Joke | null = null): BoardEvent {
  return {
    seq: m.state.seq + 1,
    playerId: m.player.id,
    name: m.player.name,
    tree: m.player.tree,
    roll: m.roll,
    kind,
    text,
    joke,
    byHost: m.byHost,
  };
}

function replacePlayer(state: BoardState, player: BoardPlayer): BoardState {
  return { ...state, players: state.players.map((entry) => (entry.id === player.id ? player : entry)) };
}

function nextTurn(state: BoardState): number {
  if (state.players.length === 0) return 0;
  return (state.turn + 1) % state.players.length;
}

function rolledText(roll: number | null): string {
  return roll == null ? "" : `Rolled a ${roll}. `;
}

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
    pending: { playerId: m.player.id, steps, roll: m.roll },
    last: event(m, "fork", `${rolledText(m.roll)}${m.player.name} reached a fork. Pick a path.`),
    seq: m.state.seq + 1,
  });
}

/** Apply the square the player stopped on, then pass the turn. */
function land(m: Mover): BoardState {
  let player = { ...m.player };
  const space = SPACES[player.pos];
  let last: BoardEvent;
  let jokeCursor = m.state.jokeCursor;
  let phase: BoardState["phase"] = m.state.phase;
  let winnerId = m.state.winnerId;
  const roll = rolledText(m.roll);

  if (space.kind === "finish") {
    if (player.gifts >= GIFTS_TO_FINISH) {
      phase = "won";
      winnerId = player.id;
      last = event(m, "win", `${roll}${player.name} made it to the North Pole with ${player.gifts} gifts and wins!`);
    } else {
      const need = GIFTS_TO_FINISH - player.gifts;
      player = { ...player, pos: LOOP_BACK, route: null };
      const after = replacePlayer(m.state, player);
      const looped = bump(after, {
        pending: { playerId: player.id, steps: 0, roll: m.roll },
        last: event(
          { ...m, player },
          "loop",
          `${roll}${player.name} reached the North Pole but needs ${need} more ${need === 1 ? "gift" : "gifts"}. Loop back and pick a path.`,
        ),
        seq: m.state.seq + 1,
      });
      return looped;
    }
  } else if (space.kind === "ladder" && space.to != null) {
    player = { ...player, pos: space.to };
    last = event(m, "ladder", `${roll}Candy-cane ladder! ${player.name} climbs up.`);
  } else if (space.kind === "slide" && space.to != null) {
    player = { ...player, pos: space.to };
    last = event(m, "slide", `${roll}Icy slide! ${player.name} slides back down.`);
  } else if (space.kind === "gift") {
    player = { ...player, gifts: player.gifts + 1 };
    const count = Math.min(player.gifts, GIFTS_TO_FINISH);
    last = event(m, "gift", `${roll}${player.name} found a gift! That is ${count} of ${GIFTS_TO_FINISH}.`);
  } else if (space.kind === "joke") {
    const joke = JOKES[jokeCursor % JOKES.length];
    jokeCursor += 1;
    last = event(m, "joke", `${roll}${player.name} landed on a joke square.`, joke);
  } else if (space.kind === "fork" && player.route) {
    const path = player.route === "icy" ? "the icy shortcut" : "the cozy path";
    last = event(m, "move", `${roll}${player.name} will take ${path}.`);
  } else {
    last = event(m, "move", `${roll}${player.name} moves along.`);
  }

  const after = replacePlayer(m.state, player);
  return bump(after, {
    phase,
    winnerId,
    pending: null,
    last,
    jokeCursor,
    seq: m.state.seq + 1,
    turn: phase === "won" ? after.turn : nextTurn(after),
  });
}

export function rollDie(random: () => number = Math.random): number {
  return Math.min(6, Math.max(1, Math.floor(random() * 6) + 1));
}

export function roll(
  state: BoardState,
  playerId: string,
  options: { byHost?: boolean; random?: () => number } = {},
): BoardState {
  if (state.phase === "won") throw new BoardError("This game is over. The host can start a new one.", 409);
  const player = findPlayer(state, playerId);
  if (state.pending) throw new BoardError("Waiting for a path to be picked at the fork.", 409);
  const current = currentPlayer(state);
  if (!current || current.id !== player.id) throw new BoardError("It's not your turn yet.", 409);
  const value = rollDie(options.random);
  return walk({ state, player, roll: value, byHost: Boolean(options.byHost) }, value);
}

export function chooseRoute(state: BoardState, playerId: string, route: unknown, byHost = false): BoardState {
  if (route !== "icy" && route !== "cozy") throw new BoardError("Pick the icy shortcut or the cozy path.");
  const pending = state.pending;
  if (!pending || pending.playerId !== playerId) throw new BoardError("There is no fork to pick right now.", 409);
  const picked: Route = route === "icy" ? "icy" : "cozy";
  const player: BoardPlayer = { ...findPlayer(state, playerId), route: picked };
  const cleared = { ...state, pending: null };
  return walk({ state: cleared, player, roll: pending.roll, byHost }, pending.steps);
}

export function skipTurn(state: BoardState): BoardState {
  const current = currentPlayer(state);
  if (!current || state.phase === "won") throw new BoardError("There is no turn to skip.", 409);
  const m: Mover = { state, player: current, roll: null, byHost: true };
  return bump(state, {
    pending: null,
    turn: nextTurn(state),
    last: event(m, "skip", `${current.name}'s turn was skipped.`),
    seq: state.seq + 1,
  });
}

export function removePlayer(state: BoardState, playerId: string): BoardState {
  const index = state.players.findIndex((entry) => entry.id === playerId);
  if (index < 0) throw new BoardError("That player already left.", 404);
  const players = state.players.filter((entry) => entry.id !== playerId);
  let turn = state.turn % Math.max(1, state.players.length);
  if (index < turn) turn -= 1;
  if (players.length === 0) turn = 0;
  else turn %= players.length;
  return bump(state, {
    players,
    turn,
    pending: state.pending?.playerId === playerId ? null : state.pending,
    winnerId: state.winnerId === playerId ? null : state.winnerId,
    phase: state.winnerId === playerId ? "playing" : state.phase,
  });
}

/** Same players, everyone back to the start. */
export function restart(state: BoardState): BoardState {
  return bump(state, {
    phase: "playing",
    players: state.players.map((entry) => ({ ...entry, pos: START, gifts: 0, route: null })),
    turn: 0,
    pending: null,
    last: null,
    winnerId: null,
  });
}

/** Empty board, nobody on it. */
export function clearBoard(state: BoardState): BoardState {
  return { ...freshBoard(), revision: state.revision + 1, seq: state.seq };
}

export type HostAction =
  | { action: "roll" }
  | { action: "choose"; route: Route }
  | { action: "skip" }
  | { action: "remove"; playerId: string }
  | { action: "restart" }
  | { action: "clear" };

export function parseHostAction(body: Record<string, unknown>): HostAction {
  switch (body.action) {
    case "roll":
    case "skip":
    case "restart":
    case "clear":
      return { action: body.action };
    case "choose":
      if (body.route !== "icy" && body.route !== "cozy") throw new BoardError("Pick the icy shortcut or the cozy path.");
      return { action: "choose", route: body.route };
    case "remove":
      if (typeof body.playerId !== "string") throw new BoardError("Pick a player to remove.");
      return { action: "remove", playerId: body.playerId };
    default:
      throw new BoardError("Unknown host action.");
  }
}

export function applyHost(state: BoardState, action: HostAction, random?: () => number): BoardState {
  switch (action.action) {
    case "roll": {
      const current = currentPlayer(state);
      if (!current) throw new BoardError("Nobody is on the board yet.", 409);
      return roll(state, current.id, { byHost: true, random });
    }
    case "choose": {
      if (!state.pending) throw new BoardError("There is no fork to pick right now.", 409);
      return chooseRoute(state, state.pending.playerId, action.route, true);
    }
    case "skip":
      return skipTurn(state);
    case "remove":
      return removePlayer(state, action.playerId);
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

/** What every screen sees. Player ids are included so the host can act on a row. */
export type BoardView = {
  revision: number;
  phase: BoardState["phase"];
  players: (Omit<BoardPlayer, "route" | "joinedAt"> & { treeLabel: string })[];
  turnId: string | null;
  turnName: string | null;
  pending: Pending | null;
  last: BoardEvent | null;
  winnerId: string | null;
  takenTrees: string[];
  you: string | null;
};

export function boardView(state: BoardState, youId: string | null): BoardView {
  const current = currentPlayer(state);
  const you = youId && state.players.some((entry) => entry.id === youId) ? youId : null;
  return {
    revision: state.revision,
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
    pending: state.pending,
    last: state.last,
    winnerId: state.winnerId,
    takenTrees: state.players.map((entry) => entry.tree),
    you,
  };
}

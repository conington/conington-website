import { MAX_NAME_LENGTH, MAX_PLAYERS } from "./constants";
import { GameError } from "./errors";
import { CARD_CELLS, FREE_INDEX, LINES, lineById, type BingoLine, type LineId } from "./lines";
import { BINGO_CONFIRMED_MESSAGE, BINGO_NOT_YET_MESSAGE } from "./messages";
import { WORD_POOL_SIZE, WORDS } from "./words";
import type { HostActionName } from "./view-types";

export type BingoPlayer = {
  id: string;
  name: string;
  joinedAt: number;
  /** 25 cells. Index 12 is null (FREE). Every other entry is a word id. */
  cells: (number | null)[];
  marks: boolean[];
  bingo: { at: number; line: LineId } | null;
};

export type ClaimRecord = {
  playerId: string;
  name: string;
  at: number;
  line: LineId;
  ok: boolean;
};

export type CalledWord = {
  wordId: number;
  calledAt: number;
};

export type GameState = {
  v: 1;
  revision: number;
  called: CalledWord[];
  players: BingoPlayer[];
  claims: ClaimRecord[];
};

const HOST_ACTIONS: readonly HostActionName[] = ["call", "uncall", "clear-called", "reset"];

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

export function freshState(): GameState {
  return {
    v: 1,
    revision: 0,
    called: [],
    players: [],
    claims: [],
  };
}

export function isHostAction(value: unknown): value is HostActionName {
  return typeof value === "string" && HOST_ACTIONS.includes(value as HostActionName);
}

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function dealCard(rng: () => number): (number | null)[] {
  if (WORDS.length !== WORD_POOL_SIZE || WORD_POOL_SIZE < 24) {
    throw new GameError("The word pool is misconfigured.", 500);
  }
  const ids = WORDS.map((entry) => entry.id);
  for (let index = ids.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    const current = ids[index];
    ids[index] = ids[swap] as number;
    ids[swap] = current as number;
  }
  const cells: (number | null)[] = [];
  let cursor = 0;
  for (let index = 0; index < CARD_CELLS; index += 1) {
    if (index === FREE_INDEX) {
      cells.push(null);
    } else {
      cells.push(ids[cursor] as number);
      cursor += 1;
    }
  }
  const picked = cells.filter((id): id is number => id != null);
  if (picked.length !== 24 || new Set(picked).size !== 24 || cells[FREE_INDEX] !== null) {
    throw new GameError("The word pool is misconfigured.", 500);
  }
  return cells;
}

export function joinPlayer(
  state: GameState,
  rawName: string,
  now: number,
  playerId: string,
  rng: () => number,
): GameState {
  const name = normalizeName(rawName);
  if (!name) throw new GameError("Enter a name to join.", 400);
  if (name.length > MAX_NAME_LENGTH) {
    throw new GameError("Names can be up to 20 characters.", 400);
  }
  if (CONTROL_CHARS.test(name)) {
    throw new GameError("That name has characters we can't show.", 400);
  }

  const byId = state.players.find((player) => player.id === playerId);
  const byName = state.players.find((player) => player.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (byId && byName && byId.id === byName.id) {
    return state;
  }
  if (byId) {
    throw new GameError("That seat is already saved under a different name.", 409);
  }
  if (byName) {
    throw new GameError("Someone already grabbed that name. Try a nickname or a last initial?", 409);
  }
  if (state.players.length >= MAX_PLAYERS) {
    throw new GameError("The fair is full. Ask the host if there's room.", 409);
  }

  const marks = Array.from({ length: CARD_CELLS }, () => false);
  marks[FREE_INDEX] = true;
  const player: BingoPlayer = {
    id: playerId,
    name,
    joinedAt: now,
    cells: dealCard(rng),
    marks,
    bingo: null,
  };
  return commit(state, { players: [...state.players, player] });
}

export function leavePlayer(state: GameState, playerId: string): GameState {
  if (!state.players.some((player) => player.id === playerId)) {
    throw new GameError("You're not in this game.", 400);
  }
  return commit(state, {
    players: state.players.filter((player) => player.id !== playerId),
    claims: state.claims.filter((claim) => claim.playerId !== playerId),
  });
}

export function markCell(state: GameState, playerId: string, index: number, marked: boolean): GameState {
  if (!Number.isInteger(index) || index < 0 || index >= CARD_CELLS) {
    throw new GameError("That square isn't on the card.", 400);
  }
  const player = requirePlayer(state, playerId);
  if (index === FREE_INDEX) return state;
  if (player.marks[index] === marked) return state;
  const marks = player.marks.slice();
  marks[index] = marked;
  return commit(state, {
    players: state.players.map((entry) => (entry.id === playerId ? { ...entry, marks } : entry)),
  });
}

export type ClaimOutcome = {
  state: GameState;
  confirmed: boolean;
  message: string;
};

export function claimBingo(state: GameState, playerId: string, now: number): ClaimOutcome {
  const player = requirePlayer(state, playerId);
  if (player.bingo) {
    return { state, confirmed: true, message: BINGO_CONFIRMED_MESSAGE };
  }
  const marked = markedLines(player);
  if (marked.length === 0) {
    throw new GameError("Get five in a row before you call bingo.", 400);
  }
  const called = new Set(state.called.map((entry) => entry.wordId));
  const valid = marked.find((line) => lineIsCalled(player, line, called));
  if (!valid) {
    const attempted = marked[0] as BingoLine;
    return {
      state: commit(state, {
        claims: [...state.claims, claimRecord(player, now, attempted.id, false)],
      }),
      confirmed: false,
      message: BINGO_NOT_YET_MESSAGE,
    };
  }
  const players = state.players.map((entry) =>
    entry.id === playerId ? { ...entry, bingo: { at: now, line: valid.id } } : entry,
  );
  return {
    state: commit(state, {
      players,
      claims: [...state.claims, claimRecord(player, now, valid.id, true)],
    }),
    confirmed: true,
    message: BINGO_CONFIRMED_MESSAGE,
  };
}

export function callWord(state: GameState, wordId: number, now: number): GameState {
  assertWordId(wordId);
  if (state.called.some((entry) => entry.wordId === wordId)) return state;
  return commit(state, { called: [...state.called, { wordId, calledAt: now }] });
}

export function uncallWord(state: GameState, wordId: number): GameState {
  assertWordId(wordId);
  if (!state.called.some((entry) => entry.wordId === wordId)) {
    throw new GameError("That word hasn't been called.", 400);
  }
  return commit(state, { called: state.called.filter((entry) => entry.wordId !== wordId) });
}

export function clearCalled(state: GameState): GameState {
  if (state.called.length === 0) return state;
  return commit(state, { called: [] });
}

export function applyHostAction(
  state: GameState,
  action: HostActionName,
  wordId: number | null,
  now: number,
): GameState {
  switch (action) {
    case "call":
      if (wordId == null) throw new GameError("Pick a word from the list.", 400);
      return callWord(state, wordId, now);
    case "uncall":
      if (wordId == null) throw new GameError("Pick a word from the list.", 400);
      return uncallWord(state, wordId);
    case "clear-called":
      return clearCalled(state);
    case "reset":
      return resetGame(state);
    default:
      throw new GameError("Unknown host action.", 400);
  }
}

export function markedLines(player: BingoPlayer): BingoLine[] {
  return LINES.filter((line) => line.cells.every((index) => index === FREE_INDEX || player.marks[index] === true));
}

export function lineLabel(id: LineId): string {
  return lineById(id)?.label ?? id;
}

function lineIsCalled(player: BingoPlayer, line: BingoLine, called: ReadonlySet<number>): boolean {
  return line.cells.every((index) => {
    if (index === FREE_INDEX) return true;
    const wordId = player.cells[index];
    return wordId != null && called.has(wordId);
  });
}

function claimRecord(player: BingoPlayer, at: number, line: LineId, ok: boolean): ClaimRecord {
  return { playerId: player.id, name: player.name, at, line, ok };
}

function assertWordId(wordId: number): void {
  if (!Number.isInteger(wordId) || wordId < 0 || wordId >= WORDS.length || WORDS[wordId]?.id !== wordId) {
    throw new GameError("Pick a word from the list.", 400);
  }
}

function requirePlayer(state: GameState, playerId: string): BingoPlayer {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new GameError("Join the game before you do that.", 400);
  return player;
}

function resetGame(state: GameState): GameState {
  const next = freshState();
  next.revision = state.revision + 1;
  return next;
}

function commit(state: GameState, patch: Partial<GameState>): GameState {
  return { ...state, ...patch, v: 1, revision: state.revision + 1 };
}

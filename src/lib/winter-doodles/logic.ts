import { DRAWING_MS, GRACE_MS, MAX_NAME_LENGTH, MAX_PLAYERS, POINTS_PER_VOTE, PROMPTS } from "./constants";
import { GameError } from "./errors";
import type { HostActionName, RankedPlayer, Role } from "./view-types";

export type Player = {
  id: string;
  name: string;
  role: Role;
  score: number;
  joinedAt: number;
};

export type DrawingMeta = {
  drawingId: string;
  submittedAt: number;
  bytes: number;
};

export type GameState = {
  v: 1;
  revision: number;
  phase: "lobby" | "drawing" | "voting" | "results" | "podium";
  drawingStartedAt: number | null;
  players: Player[];
  /** Keyed by player id. Bytes live in a separate key, never here. */
  drawings: Record<string, DrawingMeta>;
  /** Voter id -> drawing id. */
  votes: Record<string, string>;
  /** Stable anonymous order for the voting gallery. */
  galleryOrder: string[];
  /** Picks the prompt. Older saved games have no round, which means 0. */
  round?: number;
};

const HOST_ACTIONS: readonly HostActionName[] = ["start", "next", "reveal", "reset", "again"];

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

export function freshState(): GameState {
  return {
    v: 1,
    revision: 0,
    phase: "lobby",
    drawingStartedAt: null,
    players: [],
    drawings: {},
    votes: {},
    galleryOrder: [],
  };
}

export function isHostAction(value: unknown): value is HostActionName {
  return typeof value === "string" && HOST_ACTIONS.includes(value as HostActionName);
}

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function drawingClosesAt(startedAt: number): number {
  return startedAt + DRAWING_MS + GRACE_MS;
}

export function rankedPlayers(players: readonly Player[], youId?: string | null): RankedPlayer[] {
  const contenders = players.filter((player) => player.role === "player");
  const sorted = [...contenders].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return a.name.localeCompare(b.name);
  });

  let rank = 0;
  let previousScore: number | null = null;
  return sorted.map((player, index) => {
    if (previousScore === null || player.score !== previousScore) {
      rank = index + 1;
      previousScore = player.score;
    }
    return {
      rank,
      name: player.name,
      score: player.score,
      votes: Math.round(player.score / POINTS_PER_VOTE),
      isYou: youId != null && player.id === youId,
    };
  });
}

/** Top three ranks, keeping everyone who ties for the last place shown. */
export function podiumPlaces(ranked: readonly RankedPlayer[]): RankedPlayer[] {
  const seen = new Set<number>();
  const places: RankedPlayer[] = [];
  for (const player of ranked) {
    if (!seen.has(player.rank)) {
      if (seen.size >= 3) break;
      seen.add(player.rank);
    }
    places.push(player);
  }
  return places;
}

function commit(state: GameState, patch: Partial<GameState>): GameState {
  return { ...state, ...patch, v: 1, revision: state.revision + 1 };
}

function requirePlayer(state: GameState, playerId: string): Player {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new GameError("Join the game before you do that.", 400);
  return player;
}

export function joinPlayer(state: GameState, rawName: string, now: number, playerId: string): GameState {
  const name = normalizeName(rawName);
  if (!name) throw new GameError("Enter a name to join.", 400);
  if (name.length > MAX_NAME_LENGTH) {
    throw new GameError("Names can be up to 20 characters.", 400);
  }
  if (CONTROL_CHARS.test(name)) {
    throw new GameError("That name has characters we can't show.", 400);
  }
  const taken = state.players.some((player) => player.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (taken) {
    throw new GameError("Someone already grabbed that name. Try a nickname or a last initial?", 409);
  }
  if (state.players.length >= MAX_PLAYERS) {
    throw new GameError("The table is full. Ask the host if there's room.", 409);
  }
  const role: Role = state.phase === "lobby" ? "player" : "spectator";
  return commit(state, {
    players: [...state.players, { id: playerId, name, role, score: 0, joinedAt: now }],
  });
}

export function leavePlayer(state: GameState, playerId: string): GameState {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new GameError("You're not in this game.", 400);
  const drawing = state.drawings[playerId];
  const drawings = { ...state.drawings };
  delete drawings[playerId];
  const votes: Record<string, string> = {};
  for (const [voterId, target] of Object.entries(state.votes)) {
    if (voterId === playerId) continue;
    if (drawing && target === drawing.drawingId) continue;
    votes[voterId] = target;
  }
  return commit(state, {
    players: state.players.filter((entry) => entry.id !== playerId),
    drawings,
    votes,
    galleryOrder: drawing ? state.galleryOrder.filter((id) => id !== drawing.drawingId) : state.galleryOrder,
  });
}

export function submitDrawing(
  state: GameState,
  playerId: string,
  drawingId: string,
  bytes: number,
  now: number,
): GameState {
  if (state.phase !== "drawing" || state.drawingStartedAt == null) {
    throw new GameError("Drawing is closed.", 400);
  }
  const player = requirePlayer(state, playerId);
  if (player.role !== "player") {
    throw new GameError("You're in for the next game, so this round is watch-only.", 403);
  }
  if (state.drawings[playerId]) {
    throw new GameError("You've already turned your doodle in.", 409);
  }
  if (now < state.drawingStartedAt || now >= drawingClosesAt(state.drawingStartedAt)) {
    throw new GameError("Time's up. That doodle didn't make it in.", 400);
  }
  if (!Number.isInteger(bytes) || bytes <= 0) {
    throw new GameError("That drawing was empty.", 400);
  }
  return commit(state, {
    drawings: {
      ...state.drawings,
      [playerId]: { drawingId, submittedAt: now, bytes },
    },
  });
}

export function submitVote(state: GameState, playerId: string, drawingId: string): GameState {
  if (state.phase !== "voting") {
    throw new GameError("Voting isn't open.", 400);
  }
  const player = requirePlayer(state, playerId);
  if (player.role !== "player") {
    throw new GameError("You're in for the next game, so this round is watch-only.", 403);
  }
  if (state.votes[playerId]) {
    throw new GameError("You've already voted.", 409);
  }
  const artistId = Object.entries(state.drawings).find(([, meta]) => meta.drawingId === drawingId)?.[0];
  if (!artistId || !state.galleryOrder.includes(drawingId)) {
    throw new GameError("That doodle isn't in the gallery.", 400);
  }
  if (artistId === playerId) {
    throw new GameError("You can't vote for your own doodle.", 400);
  }
  return commit(state, {
    votes: { ...state.votes, [playerId]: drawingId },
  });
}

export function voteCounts(state: GameState): Map<string, number> {
  const owner = new Map<string, string>();
  for (const [playerId, meta] of Object.entries(state.drawings)) {
    owner.set(meta.drawingId, playerId);
  }
  const counts = new Map<string, number>();
  for (const drawingId of Object.values(state.votes)) {
    const playerId = owner.get(drawingId);
    if (!playerId) continue;
    counts.set(playerId, (counts.get(playerId) ?? 0) + 1);
  }
  return counts;
}

export function applyHostAction(state: GameState, action: HostActionName, now: number): GameState {
  switch (action) {
    case "start":
      return startRound(state, now);
    case "next":
      return advance(state);
    case "reveal":
      return reveal(state);
    case "reset":
      return resetGame(state);
    case "again":
      return playAgain(state);
    default:
      throw new GameError("Unknown host action.", 400);
  }
}

function startRound(state: GameState, now: number): GameState {
  if (state.phase !== "lobby") {
    throw new GameError("The round has already started.", 400);
  }
  return commit(state, {
    phase: "drawing",
    drawingStartedAt: now,
    drawings: {},
    votes: {},
    galleryOrder: [],
  });
}

function advance(state: GameState): GameState {
  if (state.phase === "drawing") return openVoting(state);
  if (state.phase === "voting") return openResults(state);
  if (state.phase === "results") return commit(state, { phase: "podium" });
  if (state.phase === "lobby") {
    throw new GameError("Start the round before moving on.", 400);
  }
  throw new GameError("This round is over. Reset to play again.", 400);
}

function reveal(state: GameState): GameState {
  if (state.phase !== "voting") {
    throw new GameError("Reveal shows the winner after voting.", 400);
  }
  return openResults(state);
}

function openVoting(state: GameState): GameState {
  const ids = state.players
    .map((player) => state.drawings[player.id]?.drawingId)
    .filter((id): id is string => typeof id === "string");
  return commit(state, {
    phase: "voting",
    galleryOrder: shuffle(ids),
  });
}

function openResults(state: GameState): GameState {
  const counts = voteCounts(state);
  const players = state.players.map((player) => ({
    ...player,
    score: player.role === "player" ? (counts.get(player.id) ?? 0) * POINTS_PER_VOTE : 0,
  }));
  return commit(state, { phase: "results", players });
}

function resetGame(state: GameState): GameState {
  const next = freshState();
  // Keep climbing so a poll from before the reset cannot overwrite it.
  next.revision = state.revision + 1;
  next.round = (state.round ?? 0) + 1;
  return next;
}

/** Same players, a new prompt, back to the lobby. */
function playAgain(state: GameState): GameState {
  if (state.phase === "drawing" || state.phase === "voting") {
    throw new GameError("Finish this round first.", 400);
  }
  return commit(state, {
    phase: "lobby",
    drawingStartedAt: null,
    drawings: {},
    votes: {},
    galleryOrder: [],
    round: (state.round ?? 0) + 1,
    players: state.players.map((player) => ({ ...player, score: 0 })),
  });
}

export function promptFor(state: Pick<GameState, "round">): string {
  const round = Math.max(0, Math.floor(state.round ?? 0));
  return PROMPTS[round % PROMPTS.length] ?? PROMPTS[0];
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    const current = copy[index];
    copy[index] = copy[swap] as T;
    copy[swap] = current as T;
  }
  return copy;
}

export function imageIds(state: GameState): string[] {
  return Object.values(state.drawings).map((meta) => meta.drawingId);
}

import { randomInt } from "node:crypto";

import { CONTENT, clueById, type Clue, type RaceCard } from "./content";
import type { PlayerId } from "./constants";
import {
  DRAW_GRACE_MS,
  DRAW_MS,
  JEOPARDY_MS,
  MAX_DRAWING_CHARS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  RACE_CHALLENGE_MS,
  SURVEY_GUESS_MS,
  VOTE_MS,
} from "./constants";
import { GameError } from "./errors";
import { answersMatch, foldAnswer } from "./match";

export type Screen = "welcome" | "jeopardy" | "survey" | "snowman" | "race" | "results";

export type Player = { id: string; nickname: string; removed: boolean };

export type JeopardyState = {
  status: "board" | "open" | "done";
  used: string[];
  turn: PlayerId;
  clueId: string | null;
  endsAt: number | null;
  paused: boolean;
  remainingMs: number | null;
  answers: Record<string, Partial<Record<PlayerId, { text: string; playerId: string }>>>;
  marks: Record<string, Partial<Record<PlayerId, "right" | "wrong">>>;
  scores: Record<PlayerId, number>;
};

export type SurveyState = {
  phase: "idle" | "open" | "review" | "round" | "done";
  answers: Record<string, string[] | null>;
  merges: Record<string, string>[];
  prompt: number;
  endsAt: number | null;
  guesses: Record<string, Partial<Record<PlayerId, string[]>>>;
  flipped: number[];
  confirmed: Record<string, Partial<Record<PlayerId, number[]>>>;
  scores: Record<PlayerId, number>;
};

export type SnowmanState = {
  rounds: number;
  round: number;
  prompt: string;
  phase: "setup" | "draw" | "gallery" | "vote" | "reveal" | "done";
  optOut: Record<string, boolean>;
  endsAt: number | null;
  drawings: Record<string, Record<string, string>>;
  order: Record<string, string[]>;
  votes: Record<string, Record<string, string>>;
  votingClosed: boolean;
};

export type RaceChallenge = { card: number; endsAt: number; text: string; playerId: string | null };

export type RaceState = {
  phase: "setup" | "turn" | "challenge" | "tie" | "done";
  positions: Record<PlayerId, number>;
  turn: PlayerId;
  rolled: boolean;
  lastRoll: number | null;
  message: string;
  deck: number[];
  challenge: RaceChallenge | null;
  winner: PlayerId | null;
  tiePlayers: PlayerId[];
  tieRolls: Partial<Record<PlayerId, number>>;
};

export type GameState = {
  v: 3;
  revision: number;
  ended: boolean;
  live: boolean;
  screen: Screen;
  players: Player[];
  startPlayer: PlayerId;
  tiePick: string | null;
  jeopardy: JeopardyState;
  survey: SurveyState;
  snowman: SnowmanState;
  race: RaceState;
};

const SCREENS = new Set<Screen>(["welcome", "jeopardy", "survey", "snowman", "race", "results"]);

export function zeroScores(): Record<PlayerId, number> {
  return {};
}

export function freshJeopardy(): JeopardyState {
  return {
    status: "board",
    used: [],
    turn: "",
    clueId: null,
    endsAt: null,
    paused: false,
    remainingMs: null,
    answers: {},
    marks: {},
    scores: zeroScores(),
  };
}

export function freshSurvey(): SurveyState {
  return {
    phase: "idle",
    answers: {},
    merges: [{}, {}, {}, {}, {}, {}],
    prompt: 0,
    endsAt: null,
    guesses: {},
    flipped: [0, 0, 0, 0, 0, 0],
    confirmed: {},
    scores: zeroScores(),
  };
}

export function freshSnowman(): SnowmanState {
  return {
    rounds: 1,
    round: 1,
    prompt: CONTENT.snowman.prompts[0] ?? "A snowman ice skating",
    phase: "setup",
    optOut: {},
    endsAt: null,
    drawings: {},
    order: {},
    votes: {},
    votingClosed: false,
  };
}

export function freshRace(): RaceState {
  return {
    phase: "setup",
    positions: {},
    turn: "",
    rolled: false,
    lastRoll: null,
    message: "",
    deck: [],
    challenge: null,
    winner: null,
    tiePlayers: [],
    tieRolls: {},
  };
}

export function freshState(): GameState {
  return {
    v: 3,
    revision: 0,
    ended: false,
    live: false,
    screen: "welcome",
    players: [],
    startPlayer: "",
    tiePick: null,
    jeopardy: freshJeopardy(),
    survey: freshSurvey(),
    snowman: freshSnowman(),
    race: freshRace(),
  };
}

export function endedState(revision: number): GameState {
  const state = freshState();
  state.ended = true;
  state.revision = revision;
  return state;
}

function commit(state: GameState, patch: Partial<GameState>): GameState {
  return { ...state, ...patch, revision: state.revision + 1 };
}

function requireLive(state: GameState): void {
  if (!state.live || state.ended) throw new GameError("The game hasn't started.", 400);
}

/** Reads a value from a record only if the key is the record's own property (never from Object.prototype). */
export function own<T>(record: Partial<Record<string, T>> | null | undefined, key: string | null | undefined): T | undefined {
  if (!record || key == null) return undefined;
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function isPlayer(state: GameState, value: unknown): value is PlayerId {
  return typeof value === "string" && activePlayers(state).some((player) => player.id === value);
}

function requirePlayer(state: GameState, value: unknown): PlayerId {
  if (!isPlayer(state, value)) throw new GameError("Pick a player.", 400);
  return value;
}

export function turnOrder(state: GameState): PlayerId[] {
  const players = activePlayers(state).map((player) => player.id);
  if (players.length === 0) return [];
  const index = Math.max(0, players.indexOf(state.startPlayer));
  return [...players.slice(index), ...players.slice(0, index)];
}

export function nextPlayer(current: PlayerId, state: GameState): PlayerId {
  const order = turnOrder(state);
  if (order.length === 0) return current;
  const index = order.indexOf(current);
  const at = index < 0 ? 0 : index;
  return order[(at + 1) % order.length] ?? current;
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((player) => !player.removed);
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1);
    const current = copy[index];
    copy[index] = copy[swap] as T;
    copy[swap] = current as T;
  }
  return copy;
}

function playerById(state: GameState, id: string): Player {
  const player = state.players.find((item) => item.id === id && !item.removed);
  if (!player) throw new GameError("You're not in this game.", 403);
  return player;
}

function clampScore(value: number): number {
  return Math.max(0, Math.round(value));
}

export function jeopardyRemaining(game: JeopardyState, now: number): number | null {
  if (game.status !== "open" || !game.clueId) return null;
  if (game.paused) return Math.max(0, game.remainingMs ?? 0);
  if (game.endsAt == null) return null;
  return Math.max(0, game.endsAt - now);
}

export function surveyGroups(survey: SurveyState, prompt: number): { label: string; count: number; norms: string[] }[] {
  const counts = new Map<string, { label: string; count: number; norms: string[] }>();
  const merges = survey.merges[prompt] ?? {};
  for (const answers of Object.values(survey.answers)) {
    const text = answers?.[prompt]?.trim() ?? "";
    if (!text) continue;
    const norm = foldAnswer(text);
    if (!norm) continue;
    const label = merges[norm] || text.trim();
    const key = foldAnswer(label);
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      existing.norms.push(norm);
    } else {
      counts.set(key, { label, count: 1, norms: [norm] });
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function topSlots(survey: SurveyState, prompt: number) {
  return surveyGroups(survey, prompt).slice(0, 5);
}

function nick(value: unknown): string {
  if (typeof value !== "string") throw new GameError("Enter a nickname.", 400);
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed) throw new GameError("Enter a nickname.", 400);
  if (trimmed.length > MAX_NAME_LENGTH) throw new GameError("That nickname is too long. Use 20 characters or fewer.", 400);
  return trimmed;
}

export function joinPlayer(state: GameState, id: string, nickname: string): GameState {
  if (state.ended) throw new GameError("The host ended this game.", 400);
  const name = nick(nickname);
  const taken = activePlayers(state).some(
    (player) => player.id !== id && player.nickname.localeCompare(name, undefined, { sensitivity: "accent" }) === 0,
  );
  if (taken) throw new GameError("Someone already has that name.", 409);
  if (activePlayers(state).length >= MAX_PLAYERS && !state.players.some((player) => player.id === id)) {
    throw new GameError("This game is full.", 409);
  }
  const existing = state.players.find((player) => player.id === id);
  const players = existing
    ? state.players.map((player) => (player.id === id ? { ...player, nickname: name, removed: false } : player))
    : [...state.players, { id, nickname: name, removed: false }];
  return withTurns(commit(state, { players }));
}

/** Makes sure the starting player and whose-turn fields point at someone who is still in the game. */
function withTurns(state: GameState): GameState {
  const players = activePlayers(state).map((player) => player.id);
  const first = players[0] ?? "";
  const startPlayer = players.includes(state.startPlayer) ? state.startPlayer : first;
  const positions = { ...state.race.positions };
  if (state.race.phase !== "setup" && state.race.phase !== "done") {
    for (const id of players) {
      if (own(positions, id) == null) positions[id] = 0;
    }
  }
  return {
    ...state,
    startPlayer,
    jeopardy: { ...state.jeopardy, turn: players.includes(state.jeopardy.turn) ? state.jeopardy.turn : startPlayer },
    race: {
      ...state.race,
      positions,
      turn: players.includes(state.race.turn) || state.race.phase === "done" ? state.race.turn : startPlayer,
    },
  };
}

export function leavePlayer(state: GameState, playerId: string): GameState {
  if (!state.players.some((player) => player.id === playerId)) {
    throw new GameError("You're not in this game.", 403);
  }
  return withTurns(commit(state, { players: state.players.filter((player) => player.id !== playerId) }));
}

export function removePlayer(state: GameState, playerId: string): GameState {
  if (state.ended) throw new GameError("The host ended this game.", 400);
  if (!state.players.some((player) => player.id === playerId)) throw new GameError("That player isn't here.", 404);
  return withTurns(commit(state, {
    players: state.players.map((player) => (player.id === playerId ? { ...player, removed: true } : player)),
  }));
}

function openJeopardy(state: GameState, clueId: string, now: number): GameState {
  requireLive(state);
  const game = state.jeopardy;
  if (game.status === "done") throw new GameError("Jeopardy is over.", 400);
  if (game.status === "open" && (jeopardyRemaining(game, now) ?? 0) > 0) {
    throw new GameError("Finish the open clue first.", 400);
  }
  if (game.used.includes(clueId)) throw new GameError("That clue was already used.", 400);
  clueById(clueId);
  return commit(state, {
    jeopardy: {
      ...game,
      status: "open",
      clueId,
      endsAt: now + JEOPARDY_MS,
      paused: false,
      remainingMs: null,
    },
  });
}

function pauseJeopardy(state: GameState, now: number): GameState {
  const game = state.jeopardy;
  if (game.status !== "open") throw new GameError("There isn't a clue to pause.", 400);
  if (game.paused) {
    const remaining = game.remainingMs ?? 0;
    return commit(state, {
      jeopardy: { ...game, paused: false, endsAt: now + remaining, remainingMs: null },
    });
  }
  return commit(state, {
    jeopardy: { ...game, paused: true, remainingMs: jeopardyRemaining(game, now), endsAt: null },
  });
}

function addJeopardyTime(state: GameState): GameState {
  const game = state.jeopardy;
  if (game.status !== "open") throw new GameError("There isn't a clue to extend.", 400);
  if (game.paused) {
    return commit(state, { jeopardy: { ...game, remainingMs: (game.remainingMs ?? 0) + 10_000 } });
  }
  return commit(state, { jeopardy: { ...game, endsAt: (game.endsAt ?? 0) + 10_000 } });
}

export function submitJeopardy(state: GameState, playerId: string, text: string, now: number): GameState {
  requireLive(state);
  const player = playerById(state, playerId);
  const game = state.jeopardy;
  if (game.status !== "open" || !game.clueId) throw new GameError("There's no clue open.", 400);
  if ((jeopardyRemaining(game, now) ?? 0) <= 0) throw new GameError("Time is up.", 400);
  const existing = own(own(game.answers, game.clueId), player.id);
  if (existing) throw new GameError("Answer locked in.", 409);
  const answer = text.trim().replace(/\s+/g, " ");
  if (!answer) throw new GameError("Type an answer.", 400);
  if (answer.length > 80) throw new GameError("That answer is too long.", 400);
  return commit(state, {
    jeopardy: {
      ...game,
      answers: {
        ...game.answers,
        [game.clueId]: { ...game.answers[game.clueId], [player.id]: { text: answer, playerId: player.id } },
      },
    },
  });
}

function finishClue(state: GameState, marks: JeopardyState["marks"]): GameState {
  const game = state.jeopardy;
  const clue = game.clueId ? clueById(game.clueId) : null;
  const scores = { ...game.scores };
  if (clue && game.clueId) {
    for (const playerId of Object.keys(marks[game.clueId] ?? {})) {
      if (own(own(marks, game.clueId), playerId) === "right") scores[playerId] = clampScore((own(scores, playerId) ?? 0) + clue.value);
    }
  }
  const used = game.clueId ? [...game.used, game.clueId] : game.used;
  const done = used.length >= CONTENT.jeopardy.clues.length;
  return commit(state, {
    jeopardy: {
      ...game,
      marks,
      scores,
      used,
      status: done ? "done" : "board",
      clueId: null,
      endsAt: null,
      paused: false,
      remainingMs: null,
      turn: done ? game.turn : nextPlayer(game.turn, state),
    },
  });
}

function markJeopardy(state: GameState, playerId: PlayerId, verdict: "right" | "wrong", now: number): GameState {
  const game = state.jeopardy;
  if (game.status !== "open" || !game.clueId) throw new GameError("Open a clue first.", 400);
  if ((jeopardyRemaining(game, now) ?? 0) > 0) throw new GameError("Wait for the timer to finish.", 400);
  const marks = {
    ...game.marks,
    [game.clueId]: { ...game.marks[game.clueId], [playerId]: verdict },
  };
  const players = activePlayers(state).map((player) => player.id);
  const complete = players.length > 0 && players.every((item) => own(own(marks, game.clueId), item));
  if (!complete) {
    return commit(state, { jeopardy: { ...game, marks } });
  }
  return finishClue({ ...state, jeopardy: { ...game, marks } }, marks);
}

function adjust(scores: Record<PlayerId, number>, playerId: PlayerId, delta: number): Record<PlayerId, number> {
  return { ...scores, [playerId]: clampScore((own(scores, playerId) ?? 0) + delta) };
}

function closeSurvey(state: GameState): GameState {
  if (state.survey.phase !== "open") throw new GameError("The survey isn't open.", 400);
  return commit(state, { survey: { ...state.survey, phase: "review" } });
}

export function submitSurvey(state: GameState, playerId: string, answers: unknown): GameState {
  requireLive(state);
  playerById(state, playerId);
  if (state.survey.phase !== "open") throw new GameError("The survey is closed.", 400);
  if (!Array.isArray(answers) || answers.length !== 6) throw new GameError("Answer all 6 prompts.", 400);
  const cleaned = answers.map((item) => (typeof item === "string" ? item.trim().replace(/\s+/g, " ") : ""));
  if (cleaned.some((item) => !item || item.length > 40)) {
    throw new GameError("Each answer should be 1 or 2 words.", 400);
  }
  return commit(state, { survey: { ...state.survey, answers: { ...state.survey.answers, [playerId]: cleaned } } });
}

function mergeSurvey(state: GameState, prompt: number, from: string, into: string): GameState {
  if (prompt < 0 || prompt > 5) throw new GameError("That prompt isn't on the list.", 400);
  const groups = surveyGroups(state.survey, prompt);
  const source = groups.find((group) => group.label === from);
  const target = groups.find((group) => group.label === into);
  if (!source || !target || source === target) throw new GameError("Pick two different answers to merge.", 400);
  const merges = state.survey.merges.map((item) => ({ ...item }));
  const next = merges[prompt] ?? {};
  for (const norm of [...source.norms, ...target.norms]) next[norm] = into;
  merges[prompt] = next;
  return commit(state, { survey: { ...state.survey, merges } });
}

function startSurveyRound(state: GameState, now: number): GameState {
  const survey = state.survey;
  if (survey.phase !== "review" && survey.phase !== "round") throw new GameError("Close the survey first.", 400);
  const prompt = survey.phase === "review" ? 0 : survey.prompt + 1;
  if (prompt > 5) return commit(state, { survey: { ...survey, phase: "done", endsAt: null } });
  return commit(state, {
    survey: { ...survey, phase: "round", prompt, endsAt: now + SURVEY_GUESS_MS },
  });
}

export function submitGuess(state: GameState, playerId: string, text: string, now: number): GameState {
  requireLive(state);
  const player = playerById(state, playerId);
  const survey = state.survey;
  if (survey.phase !== "round" || survey.endsAt == null || survey.endsAt <= now) {
    throw new GameError("Guessing is closed.", 400);
  }
  const guess = text.trim().replace(/\s+/g, " ");
  if (!guess || guess.length > 40) throw new GameError("Keep the guess to a few words.", 400);
  const key = String(survey.prompt);
  const current = own(own(survey.guesses, key), player.id) ?? [];
  if (current.length >= 3) throw new GameError("You already have 3 guesses.", 409);
  return commit(state, {
    survey: {
      ...survey,
      guesses: { ...survey.guesses, [key]: { ...survey.guesses[key], [player.id]: [...current, guess] } },
    },
  });
}

function flipSurvey(state: GameState): GameState {
  const survey = state.survey;
  if (survey.phase !== "round") throw new GameError("Start a prompt first.", 400);
  const slots = topSlots(survey, survey.prompt).length;
  const shown = survey.flipped[survey.prompt] ?? 0;
  if (shown >= slots) throw new GameError("Every answer is already showing.", 400);
  const flipped = survey.flipped.map((count, index) => (index === survey.prompt ? count + 1 : count));
  return commit(state, { survey: { ...survey, flipped } });
}

function confirmSurvey(state: GameState, playerId: PlayerId, slot: number): GameState {
  const survey = state.survey;
  if (survey.phase !== "round" && survey.phase !== "done") throw new GameError("Start a prompt first.", 400);
  const slots = topSlots(survey, survey.prompt);
  if (slot < 0 || slot >= slots.length) throw new GameError("That answer isn't on the board.", 400);
  const shownFromEnd = (survey.flipped[survey.prompt] ?? 0);
  const revealedIndex = slots.length - shownFromEnd;
  if (slot < revealedIndex && survey.phase === "round") throw new GameError("Flip that answer first.", 400);
  const key = String(survey.prompt);
  const current = new Set(own(own(survey.confirmed, key), playerId) ?? []);
  const adding = !current.has(slot);
  if (adding) current.add(slot);
  else current.delete(slot);
  const count = slots[slot]?.count ?? 0;
  const scores = adjust(survey.scores, playerId, adding ? count : -count);
  return commit(state, {
    survey: {
      ...survey,
      scores,
      confirmed: { ...survey.confirmed, [key]: { ...survey.confirmed[key], [playerId]: [...current] } },
    },
  });
}

function startDraw(state: GameState, now: number): GameState {
  const snow = state.snowman;
  if (snow.phase !== "setup" && snow.phase !== "reveal") throw new GameError("Start the round from the setup screen.", 400);
  const round = snow.phase === "reveal" ? snow.round : snow.round;
  return commit(state, {
    snowman: { ...snow, phase: "draw", round, endsAt: now + DRAW_MS, votingClosed: false },
  });
}

export function setOptOut(state: GameState, playerId: string, optOut: boolean): GameState {
  requireLive(state);
  playerById(state, playerId);
  if (state.snowman.phase !== "setup") throw new GameError("You can only change that before the round starts.", 400);
  return commit(state, { snowman: { ...state.snowman, optOut: { ...state.snowman.optOut, [playerId]: optOut } } });
}

export function submitDrawing(state: GameState, playerId: string, image: string, now: number): GameState {
  requireLive(state);
  const player = playerById(state, playerId);
  const snow = state.snowman;
  if (snow.phase !== "draw" || snow.endsAt == null) throw new GameError("Drawing isn't open.", 400);
  if (now > snow.endsAt + DRAW_GRACE_MS) throw new GameError("Time is up.", 400);
  if (snow.optOut[playerId]) throw new GameError("You chose not to draw this round.", 400);
  if (!image.startsWith("data:image/") || image.length > MAX_DRAWING_CHARS) {
    throw new GameError("That drawing couldn't be saved. Try a simpler one.", 400);
  }
  const key = String(snow.round);
  const drawings = { ...snow.drawings, [key]: { ...snow.drawings[key], [player.id]: image } };
  return commit(state, { snowman: { ...snow, drawings } });
}

function showGallery(state: GameState): GameState {
  const snow = state.snowman;
  if (snow.phase !== "draw") throw new GameError("Start the drawing round first.", 400);
  const key = String(snow.round);
  const ids = Object.keys(snow.drawings[key] ?? {});
  return commit(state, {
    snowman: { ...snow, phase: "gallery", endsAt: null, order: { ...snow.order, [key]: shuffle(ids) } },
  });
}

function openVoting(state: GameState, now: number): GameState {
  if (state.snowman.phase !== "gallery") throw new GameError("Show the gallery first.", 400);
  return commit(state, {
    snowman: { ...state.snowman, phase: "vote", endsAt: now + VOTE_MS, votingClosed: false },
  });
}

export function submitVote(state: GameState, playerId: string, artistId: string, now: number): GameState {
  requireLive(state);
  playerById(state, playerId);
  const snow = state.snowman;
  if (snow.phase !== "vote" || snow.votingClosed) throw new GameError("Voting is closed.", 400);
  if (snow.endsAt != null && now > snow.endsAt) throw new GameError("Voting is closed.", 400);
  if (artistId === playerId) throw new GameError("Pick someone else's drawing.", 400);
  const key = String(snow.round);
  if (!own(own(snow.drawings, key), artistId)) throw new GameError("That drawing isn't in the gallery.", 400);
  return commit(state, {
    snowman: { ...snow, votes: { ...snow.votes, [key]: { ...snow.votes[key], [playerId]: artistId } } },
  });
}

function revealSnow(state: GameState): GameState {
  if (state.snowman.phase !== "vote" && state.snowman.phase !== "gallery") {
    throw new GameError("Open voting before the reveal.", 400);
  }
  return commit(state, { snowman: { ...state.snowman, phase: "reveal", endsAt: null, votingClosed: true } });
}

export function snowmanPoints(snow: SnowmanState): Map<string, number> {
  const points = new Map<string, number>();
  for (const votes of Object.values(snow.votes)) {
    for (const artistId of Object.values(votes)) {
      points.set(artistId, (points.get(artistId) ?? 0) + 1);
    }
  }
  return points;
}

function dealRace(): number[] {
  return shuffle(CONTENT.race.challenges.map((_, index) => index));
}

function land(position: number, kind: "roll" | "bonus"): { position: number; message: string; challenge: boolean; won: boolean } {
  if (position >= 30) return { position: 30, message: "The North Pole!", challenge: false, won: true };
  if (kind === "bonus") return { position, message: "", challenge: false, won: false };
  const square = CONTENT.race.layout[position - 1];
  if (square === "candyCane") {
    const next = Math.min(30, position + 3);
    return { position: next, message: "Candy cane! Zoom ahead 3", challenge: false, won: next >= 30 };
  }
  if (square === "meltingSnowman") {
    return { position: Math.max(0, position - 2), message: "Your snowman melted! Back 2", challenge: false, won: false };
  }
  if (square === "challenge") return { position, message: "Challenge!", challenge: true, won: false };
  return { position, message: "", challenge: false, won: false };
}

function applyRoll(state: GameState, playerId: PlayerId, roll: number, now: number): GameState {
  const race = state.race;
  const start = own(race.positions, playerId) ?? 0;
  const moved = Math.min(30, start + roll);
  const effect = land(moved, "roll");
  let message = effect.message || `Rolled ${roll}.`;
  if (!effect.message) message = `Rolled a ${roll}.`;
  const positions = { ...race.positions, [playerId]: effect.won ? 30 : effect.position };
  if (effect.won) {
    return commit(state, {
      race: { ...race, positions, rolled: true, lastRoll: roll, message: `${message} The North Pole!`, phase: "done", winner: playerId, challenge: null },
    });
  }
  if (effect.challenge) {
    const [card, ...deck] = race.deck.length > 0 ? race.deck : dealRace();
    if (card == null) throw new GameError("There are no challenge cards left.", 400);
    return commit(state, {
      race: {
        ...race,
        positions,
        rolled: true,
        lastRoll: roll,
        message,
        deck,
        phase: "challenge",
        challenge: { card, endsAt: now + RACE_CHALLENGE_MS, text: "", playerId: null },
      },
    });
  }
  return commit(state, {
    race: {
      ...race,
      positions,
      rolled: false,
      lastRoll: roll,
      message,
      phase: "turn",
      turn: nextPlayer(playerId, state),
      challenge: null,
    },
  });
}

export function rollForPlayer(state: GameState, playerId: string, now: number): GameState {
  requireLive(state);
  const player = playerById(state, playerId);
  const race = state.race;
  if (race.phase === "tie") return tieRoll(state, player.id);
  if (race.phase !== "turn" || race.rolled) throw new GameError("It isn't time to roll.", 400);
  if (player.id !== race.turn) throw new GameError(`Waiting for ${playerName(state, race.turn)}.`, 400);
  return applyRoll(state, player.id, randomInt(1, 7), now);
}

function tieRoll(state: GameState, playerId: PlayerId): GameState {
  const race = state.race;
  if (!race.tiePlayers.includes(playerId)) throw new GameError("You're not in the tie-break.", 400);
  if (own(race.tieRolls, playerId) != null) throw new GameError("You already rolled.", 409);
  const tieRolls = { ...race.tieRolls, [playerId]: randomInt(1, 7) };
  if (race.tiePlayers.some((item) => own(tieRolls, item) == null)) {
    return commit(state, { race: { ...race, tieRolls } });
  }
  const best = Math.max(...race.tiePlayers.map((item) => own(tieRolls, item) ?? 0));
  const leaders = race.tiePlayers.filter((item) => own(tieRolls, item) === best);
  if (leaders.length === 1) {
    return commit(state, { race: { ...race, tieRolls, phase: "done", winner: leaders[0] ?? null, message: "Tie-break won." } });
  }
  return commit(state, {
    race: { ...race, tiePlayers: leaders, tieRolls: {}, message: "Still tied. Roll again." },
  });
}

export function submitRaceAnswer(state: GameState, playerId: string, text: string, now: number): GameState {
  requireLive(state);
  const player = playerById(state, playerId);
  const race = state.race;
  if (race.phase !== "challenge" || !race.challenge) throw new GameError("There's no challenge open.", 400);
  if (player.id !== race.turn) throw new GameError("It isn't your challenge.", 400);
  if (race.challenge.endsAt <= now) throw new GameError("Time is up.", 400);
  if (race.challenge.text) throw new GameError("Answer locked in.", 409);
  const answer = text.trim().replace(/\s+/g, " ");
  if (!answer || answer.length > 120) throw new GameError("Type an answer.", 400);
  return commit(state, { race: { ...race, challenge: { ...race.challenge, text: answer, playerId } } });
}

function judgeChallenge(state: GameState, right: boolean): GameState {
  const race = state.race;
  if (race.phase !== "challenge" || !race.challenge) throw new GameError("There's no challenge to mark.", 400);
  const playerId = race.turn;
  if (!right) {
    return commit(state, {
      race: {
        ...race,
        phase: "turn",
        rolled: false,
        challenge: null,
        message: "Not this time. Stay put.",
        turn: nextPlayer(playerId, state),
      },
    });
  }
  const next = Math.min(30, (own(race.positions, playerId) ?? 0) + 2);
  const won = next >= 30;
  return commit(state, {
    race: {
      ...race,
      positions: { ...race.positions, [playerId]: next },
      phase: won ? "done" : "turn",
      winner: won ? playerId : null,
      rolled: false,
      challenge: null,
      message: won ? "Right! Ahead 2, and that's the North Pole." : "Right! Ahead 2.",
      turn: won ? playerId : nextPlayer(playerId, state),
    },
  });
}

function endRaceEarly(state: GameState): GameState {
  const race = state.race;
  const players = activePlayers(state).map((player) => player.id);
  if (players.length === 0) throw new GameError("No one has joined.", 400);
  const best = Math.max(...players.map((playerId) => own(race.positions, playerId) ?? 0));
  const leaders = players.filter((playerId) => (own(race.positions, playerId) ?? 0) === best);
  if (leaders.length === 1) {
    return commit(state, { race: { ...race, phase: "done", winner: leaders[0] ?? null, message: "Furthest along wins.", challenge: null } });
  }
  return commit(state, {
    race: { ...race, phase: "tie", tiePlayers: leaders, tieRolls: {}, challenge: null, message: "Tied. Each tied player rolls once." },
  });
}

export function playerName(state: GameState, playerId: PlayerId | null | undefined): string {
  if (!playerId) return "a player";
  return state.players.find((player) => player.id === playerId)?.nickname ?? "a player";
}

export function raceCard(index: number): RaceCard {
  const card = CONTENT.race.challenges[index];
  if (!card) throw new GameError("That challenge card is missing.", 400);
  return card;
}

export function clueLooksRight(clue: Clue, text: string): boolean {
  return answersMatch(text, clue.answer, clue.alternates);
}

export type HostAction = { type: string; [key: string]: unknown };

export function applyHostAction(state: GameState, action: HostAction, now: number): GameState {
  switch (action.type) {
    case "start": {
      if (state.live && !state.ended) throw new GameError("The game has already started.", 400);
      const kept = state.ended ? [] : state.players.filter((player) => !player.removed);
      const next = freshState();
      next.live = true;
      next.players = kept;
      const first = kept[0]?.id ?? "";
      next.startPlayer = first;
      next.jeopardy.turn = first;
      next.race.turn = first;
      next.revision = state.revision + 1;
      return next;
    }
    case "screen": {
      requireLive(state);
      const screen = action.screen;
      if (typeof screen !== "string" || !SCREENS.has(screen as Screen)) throw new GameError("Pick a game.", 400);
      return commit(state, { screen: screen as Screen });
    }
    case "remove":
      return removePlayer(state, String(action.playerId ?? ""));
    case "bingoPick": {
      requireLive(state);
      const names = Array.isArray(action.names)
        ? action.names.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean)
        : [];
      if (names.length < 2) throw new GameError("Type at least two names.", 400);
      return commit(state, { tiePick: names[randomInt(names.length)] ?? names[0] ?? null });
    }
    case "jeopardyOpen":
      return openJeopardy(state, String(action.clueId ?? ""), now);
    case "jeopardyPause":
      return pauseJeopardy(state, now);
    case "jeopardyAdd":
      return addJeopardyTime(state);
    case "jeopardyMark":
      return markJeopardy(state, requirePlayer(state, action.playerId), action.verdict === "right" ? "right" : "wrong", now);
    case "jeopardyScore":
      return commit(state, {
        jeopardy: { ...state.jeopardy, scores: adjust(state.jeopardy.scores, requirePlayer(state, action.playerId), Number(action.delta) || 0) },
      });
    case "jeopardyEnd":
      return commit(state, { jeopardy: { ...state.jeopardy, status: "done", clueId: null, endsAt: null, paused: false } });
    case "surveyStart":
      requireLive(state);
      return commit(state, { survey: { ...freshSurvey(), phase: "open" } });
    case "surveyClose":
      return closeSurvey(state);
    case "surveyMerge":
      return mergeSurvey(state, Number(action.prompt), String(action.from ?? ""), String(action.into ?? ""));
    case "surveyNext":
      return startSurveyRound(state, now);
    case "surveyFlip":
      return flipSurvey(state);
    case "surveyConfirm":
      return confirmSurvey(state, requirePlayer(state, action.playerId), Number(action.slot));
    case "surveyScore":
      return commit(state, { survey: { ...state.survey, scores: adjust(state.survey.scores, requirePlayer(state, action.playerId), Number(action.delta) || 0) } });
    case "surveyEnd":
      return commit(state, { survey: { ...state.survey, phase: "done", endsAt: null } });
    case "snowRounds": {
      const rounds = Number(action.rounds);
      if (rounds < 1 || rounds > 5) throw new GameError("Pick 1 to 5 rounds.", 400);
      return commit(state, { snowman: { ...state.snowman, rounds } });
    }
    case "snowPrompt": {
      const prompt = String(action.prompt ?? "").trim();
      if (!prompt || prompt.length > 80) throw new GameError("Type a short prompt.", 400);
      return commit(state, { snowman: { ...state.snowman, prompt } });
    }
    case "snowStart":
      return startDraw(state, now);
    case "snowAdd":
      if (state.snowman.endsAt == null) throw new GameError("There isn't a timer to extend.", 400);
      return commit(state, { snowman: { ...state.snowman, endsAt: state.snowman.endsAt + 30_000 } });
    case "snowGallery":
      return showGallery(state);
    case "snowVote":
      return openVoting(state, now);
    case "snowCloseVote":
      return commit(state, { snowman: { ...state.snowman, votingClosed: true, endsAt: now } });
    case "snowReveal":
      return revealSnow(state);
    case "snowNext": {
      const snow = state.snowman;
      if (snow.round >= snow.rounds) return commit(state, { snowman: { ...snow, phase: "done" } });
      return commit(state, {
        snowman: { ...snow, round: snow.round + 1, phase: "setup", endsAt: null, votingClosed: false, prompt: CONTENT.snowman.prompts[snow.round] ?? snow.prompt },
      });
    }
    case "snowEnd":
      return commit(state, { snowman: { ...state.snowman, phase: "done", endsAt: null } });
    case "raceStart": {
      requireLive(state);
      if (CONTENT.boardError) throw new GameError(CONTENT.boardError, 400);
      const players = activePlayers(state).map((player) => player.id);
      if (players.length === 0) throw new GameError("Wait for someone to join.", 400);
      const first = state.startPlayer || players[0] || "";
      return commit(state, {
        race: {
          ...freshRace(),
          phase: "turn",
          turn: first,
          deck: dealRace(),
          positions: Object.fromEntries(players.map((playerId) => [playerId, 0])),
          message: `${playerName(state, first)}, roll.`,
        },
      });
    }
    case "raceJudge":
      return judgeChallenge(state, action.verdict === "right");
    case "raceSkip":
      return commit(state, {
        race: {
          ...state.race,
          phase: "turn",
          rolled: false,
          challenge: null,
          turn: nextPlayer(state.race.turn, state),
          message: "Turn skipped.",
        },
      });
    case "raceMove": {
      const playerId = requirePlayer(state, action.playerId);
      const square = Math.max(0, Math.min(30, Number(action.square) || 0));
      return commit(state, { race: { ...state.race, positions: { ...state.race.positions, [playerId]: square } } });
    }
    case "raceAgain":
      return commit(state, {
        race: {
          ...freshRace(),
          phase: "turn",
          turn: state.startPlayer || activePlayers(state)[0]?.id || "",
          deck: dealRace(),
          positions: Object.fromEntries(activePlayers(state).map((player) => [player.id, 0])),
          message: "Rematch. Roll.",
        },
      });
    case "raceEnd":
      return endRaceEarly(state);
    default:
      throw new GameError("Unknown host action.", 400);
  }
}

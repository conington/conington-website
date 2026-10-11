import { BASE_POINTS, MAX_NAME_LENGTH, MAX_PLAYERS, MAX_SPEED_BONUS, QUESTION_MS } from "./constants";
import { GameError } from "./errors";
import { QUESTIONS } from "./questions";
import type { HostActionName, Phase, RankedPlayer } from "./view-types";

export type Player = {
  id: string;
  name: string;
  score: number;
  joinedAt: number;
};

export type Answer = {
  optionIndex: number;
  answeredAt: number;
};

export type GameState = {
  v: 1;
  revision: number;
  phase: Phase;
  questionIndex: number | null;
  questionStartedAt: number | null;
  players: Player[];
  answers: Record<string, Answer>;
  lastPoints: Record<string, number>;
  wagers: Record<string, number>;
};

const HOST_ACTIONS: readonly HostActionName[] = [
  "start",
  "next",
  "reveal",
  "reset",
  "open-wager",
  "show-question",
];

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

export function freshState(): GameState {
  return {
    v: 1,
    revision: 0,
    phase: "lobby",
    questionIndex: null,
    questionStartedAt: null,
    players: [],
    answers: {},
    lastPoints: {},
    wagers: {},
  };
}

export function isHostAction(value: unknown): value is HostActionName {
  return typeof value === "string" && HOST_ACTIONS.includes(value as HostActionName);
}

/** Linear drop from MAX_SPEED_BONUS at 0ms to 0 at QUESTION_MS. */
export function speedBonus(elapsedMs: number): number {
  if (elapsedMs <= 0) return MAX_SPEED_BONUS;
  if (elapsedMs >= QUESTION_MS) return 0;
  return Math.round((MAX_SPEED_BONUS * (QUESTION_MS - elapsedMs)) / QUESTION_MS);
}

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function rankedPlayers(players: readonly Player[], youId?: string | null): RankedPlayer[] {
  const sorted = [...players].sort((a, b) => {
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
      isYou: youId != null && player.id === youId,
    };
  });
}

function commit(state: GameState, patch: Partial<GameState>): GameState {
  return { ...state, ...patch, v: 1, revision: state.revision + 1 };
}

function requirePlayer(state: GameState, playerId: string): Player {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) {
    throw new GameError("Join the game before you do that.", 400);
  }
  return player;
}

export function joinPlayer(
  state: GameState,
  rawName: string,
  now: number,
  playerId: string,
): GameState {
  const name = normalizeName(rawName);
  if (!name) throw new GameError("Enter a name to join.", 400);
  if (name.length > MAX_NAME_LENGTH) {
    throw new GameError("Names can be up to 20 characters.", 400);
  }
  if (CONTROL_CHARS.test(name)) {
    throw new GameError("That name has characters we can't show.", 400);
  }
  const taken = state.players.some(
    (player) => player.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
  );
  if (taken) {
    throw new GameError(
      "Someone already grabbed that name. Try a nickname or a last initial?",
      409,
    );
  }
  if (state.players.length >= MAX_PLAYERS) {
    throw new GameError("The patch is full. Ask the host if there's room.", 409);
  }
  return commit(state, {
    players: [...state.players, { id: playerId, name, score: 0, joinedAt: now }],
  });
}

export function leavePlayer(state: GameState, playerId: string): GameState {
  if (state.phase !== "lobby") {
    throw new GameError("You can only leave from the lobby.", 400);
  }
  if (!state.players.some((player) => player.id === playerId)) {
    throw new GameError("You're not in this game.", 400);
  }
  return commit(state, {
    players: state.players.filter((player) => player.id !== playerId),
  });
}

function answerInTime(answer: Answer | undefined, startedAt: number, nowCutoff: number): answer is Answer {
  return (
    answer != null &&
    answer.answeredAt >= startedAt &&
    answer.answeredAt < nowCutoff
  );
}

export function submitAnswer(
  state: GameState,
  playerId: string,
  optionIndex: number,
  now: number,
): GameState {
  if (state.phase !== "question" || state.questionIndex == null || state.questionStartedAt == null) {
    throw new GameError("There's no question open right now.", 400);
  }
  requirePlayer(state, playerId);
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
    throw new GameError("Pick one of the four answers.", 400);
  }
  if (state.answers[playerId]) {
    throw new GameError("You're already locked in for this question.", 409);
  }
  const closesAt = state.questionStartedAt + QUESTION_MS;
  if (now < state.questionStartedAt || now >= closesAt) {
    throw new GameError("Time's up. That answer didn't count.", 400);
  }
  return commit(state, {
    answers: {
      ...state.answers,
      [playerId]: { optionIndex, answeredAt: now },
    },
  });
}

export function submitWager(state: GameState, playerId: string, amount: number): GameState {
  if (state.phase !== "wager") {
    throw new GameError("Wagers are closed.", 400);
  }
  const player = requirePlayer(state, playerId);
  if (!Number.isInteger(amount) || amount < 0) {
    throw new GameError("Wager a whole number of points, 0 or more.", 400);
  }
  if (amount > player.score) {
    throw new GameError(
      player.score === 0
        ? "You're at 0 points, so the only wager is 0."
        : `You can wager up to ${player.score} points.`,
      400,
    );
  }
  return commit(state, {
    wagers: { ...state.wagers, [playerId]: amount },
  });
}

function storedWager(amount: number | undefined, score: number): number {
  if (amount == null || !Number.isInteger(amount) || amount < 0) return 0;
  return Math.min(amount, score);
}

/** Points this player earns when the current question is revealed. */
export function pointsFor(state: GameState, player: Player): number {
  const index = state.questionIndex;
  const startedAt = state.questionStartedAt;
  if (index == null || startedAt == null) return 0;
  const question = QUESTIONS[index];
  if (!question) return 0;

  const answer = state.answers[player.id];
  const inTime = answerInTime(answer, startedAt, startedAt + QUESTION_MS);
  if (!inTime) {
    if (!question.wager) return 0;
    return -storedWager(state.wagers[player.id], player.score);
  }

  const correct = answer.optionIndex === question.correctIndex;
  if (question.wager) {
    const wager = storedWager(state.wagers[player.id], player.score);
    return correct ? wager : -wager;
  }
  if (!correct) return 0;
  return BASE_POINTS + speedBonus(answer.answeredAt - startedAt);
}

export function applyHostAction(state: GameState, action: HostActionName, now: number): GameState {
  switch (action) {
    case "start":
      return startGame(state, now);
    case "next":
      return advanceQuestion(state, now);
    case "reveal":
      return revealQuestion(state);
    case "reset":
      return resetGame(state);
    case "open-wager":
      return openWager(state);
    case "show-question":
      return showWagerQuestion(state, now);
    default:
      throw new GameError("Unknown host action.", 400);
  }
}

function startGame(state: GameState, now: number): GameState {
  if (state.phase !== "lobby") {
    throw new GameError("The game has already started.", 400);
  }
  return commit(state, {
    phase: "question",
    questionIndex: 0,
    questionStartedAt: now,
    answers: {},
    lastPoints: {},
    wagers: {},
  });
}

function revealQuestion(state: GameState): GameState {
  if (state.phase !== "question" || state.questionIndex == null || state.questionStartedAt == null) {
    throw new GameError("There's no open question to reveal.", 400);
  }
  const lastPoints: Record<string, number> = {};
  const players = state.players.map((player) => {
    const delta = pointsFor(state, player);
    lastPoints[player.id] = delta;
    return { ...player, score: player.score + delta };
  });
  const last = state.questionIndex === QUESTIONS.length - 1;
  return commit(state, {
    players,
    lastPoints,
    phase: last ? "podium" : "reveal",
  });
}

function advanceQuestion(state: GameState, now: number): GameState {
  if (state.phase !== "reveal" || state.questionIndex == null) {
    throw new GameError("Reveal the current question before moving on.", 400);
  }
  if (state.questionIndex >= QUESTIONS.length - 2) {
    throw new GameError("Open the wager before the last question.", 400);
  }
  return commit(state, {
    phase: "question",
    questionIndex: state.questionIndex + 1,
    questionStartedAt: now,
    answers: {},
    lastPoints: {},
    wagers: {},
  });
}

function openWager(state: GameState): GameState {
  if (state.phase !== "reveal" || state.questionIndex !== QUESTIONS.length - 2) {
    throw new GameError("The wager opens after question 9 is revealed.", 400);
  }
  return commit(state, {
    phase: "wager",
    questionIndex: QUESTIONS.length - 1,
    questionStartedAt: null,
    answers: {},
    lastPoints: {},
    wagers: {},
  });
}

function showWagerQuestion(state: GameState, now: number): GameState {
  if (state.phase !== "wager") {
    throw new GameError("Open the wager before showing the question.", 400);
  }
  return commit(state, {
    phase: "question",
    questionIndex: QUESTIONS.length - 1,
    questionStartedAt: now,
    answers: {},
    lastPoints: {},
  });
}

function resetGame(state: GameState): GameState {
  const next = freshState();
  next.players = state.players.map((player) => ({ ...player, score: 0 }));
  // Keep climbing so a poll that left before the reset cannot overwrite it.
  next.revision = state.revision + 1;
  return next;
}

import { QUESTION_COUNT, QUESTION_MS } from "./constants";
import type { GameState, Player } from "./logic";
import { speedBonus, rankedPlayers } from "./logic";
import { QUESTIONS } from "./questions";
import type {
  HostPlayer,
  HostView,
  PlayerSelf,
  PlayerView,
  PublicQuestion,
  RankedPlayer,
  RevealInfo,
  Scoring,
} from "./view-types";

function revealed(state: GameState): boolean {
  return state.phase === "reveal" || state.phase === "podium";
}

function remainingMs(state: GameState, now: number): number | null {
  if (state.phase !== "question" || state.questionStartedAt == null) return null;
  return Math.max(0, state.questionStartedAt + QUESTION_MS - now);
}

function scoringFor(state: GameState): Scoring | null {
  if (state.questionIndex == null || state.phase === "lobby") return null;
  return QUESTIONS[state.questionIndex]?.wager ? "wager" : "speed";
}

function publicQuestion(state: GameState): PublicQuestion | null {
  if (state.phase === "lobby" || state.questionIndex == null) return null;
  const question = QUESTIONS[state.questionIndex];
  if (!question) return null;
  // The wager screen shows the category only. The prompt stays on the server
  // until the host opens the question.
  if (state.phase === "wager") {
    return { category: question.category, prompt: null, options: null };
  }
  return {
    category: question.category,
    prompt: question.prompt,
    options: [...question.options],
  };
}

function revealInfo(state: GameState): RevealInfo | null {
  if (!revealed(state) || state.questionIndex == null) return null;
  const question = QUESTIONS[state.questionIndex];
  if (!question) return null;
  return { correctIndex: question.correctIndex, funFact: question.funFact };
}

function board(state: GameState, youId: string | null): RankedPlayer[] | null {
  if (state.phase === "reveal" && state.questionIndex === 4) {
    return rankedPlayers(state.players, youId);
  }
  return null;
}

function podiumFor(
  state: GameState,
  youId: string | null,
): { places: RankedPlayer[]; everyone: RankedPlayer[] } | null {
  if (state.phase !== "podium") return null;
  const everyone = rankedPlayers(state.players, youId);
  return { places: everyone.slice(0, 3), everyone };
}

function playerWasCorrect(state: GameState, playerId: string): boolean {
  const index = state.questionIndex;
  const startedAt = state.questionStartedAt;
  if (index == null || startedAt == null) return false;
  const question = QUESTIONS[index];
  const answer = state.answers[playerId];
  if (!question || !answer) return false;
  if (answer.answeredAt < startedAt || answer.answeredAt >= startedAt + QUESTION_MS) return false;
  return answer.optionIndex === question.correctIndex;
}

function speedBonusFor(state: GameState, playerId: string): number | null {
  if (!revealed(state) || state.questionIndex == null || state.questionStartedAt == null) return null;
  const question = QUESTIONS[state.questionIndex];
  if (!question || question.wager) return null;
  if (!playerWasCorrect(state, playerId)) return 0;
  const answer = state.answers[playerId];
  if (!answer) return 0;
  return speedBonus(answer.answeredAt - state.questionStartedAt);
}

function selfView(state: GameState, player: Player | undefined): PlayerSelf | null {
  if (!player) return null;
  const answer = state.answers[player.id];
  const showResult = revealed(state);
  const wager = Object.hasOwn(state.wagers, player.id) ? (state.wagers[player.id] ?? null) : null;
  return {
    id: player.id,
    name: player.name,
    score: player.score,
    answerIndex: answer ? answer.optionIndex : null,
    wager,
    points: showResult ? (state.lastPoints[player.id] ?? 0) : null,
    speedBonus: showResult ? speedBonusFor(state, player.id) : null,
    correct: showResult ? playerWasCorrect(state, player.id) : null,
  };
}

function shared(state: GameState, now: number, youId: string | null) {
  return {
    revision: state.revision,
    phase: state.phase,
    questionNumber: state.questionIndex == null ? null : state.questionIndex + 1,
    questionCount: QUESTION_COUNT,
    scoring: scoringFor(state),
    serverNow: now,
    questionStartedAt: state.phase === "question" ? state.questionStartedAt : null,
    durationMs: QUESTION_MS,
    remainingMs: remainingMs(state, now),
    question: publicQuestion(state),
    playerCount: state.players.length,
    answerCount: Object.keys(state.answers).length,
    wagerCount: Object.keys(state.wagers).length,
    reveal: revealInfo(state),
    leaderboard: board(state, youId),
    podium: podiumFor(state, youId),
  };
}

export function playerView(state: GameState, playerId: string | null, now: number): PlayerView {
  const player = playerId ? state.players.find((entry) => entry.id === playerId) : undefined;
  return {
    ...shared(state, now, player?.id ?? null),
    you: selfView(state, player),
    roster: state.players.map((entry) => ({ name: entry.name })),
  };
}

export function hostView(state: GameState, now: number): HostView {
  const showResult = revealed(state);
  const players: HostPlayer[] = state.players.map((player) => ({
    name: player.name,
    score: player.score,
    answered: Boolean(state.answers[player.id]),
    wager: Object.hasOwn(state.wagers, player.id) ? (state.wagers[player.id] ?? null) : null,
    points: showResult ? (state.lastPoints[player.id] ?? 0) : null,
    correct: showResult ? playerWasCorrect(state, player.id) : null,
  }));
  return { ...shared(state, now, null), players };
}

/** How long each question stays open. Scoring uses this on the server. */
export const QUESTION_MS = 20_000;

export const QUESTION_COUNT = 10;

/** Correct answers earn this before the speed bonus. The wager question does not. */
export const BASE_POINTS = 500;

/** Extra points for an instant correct answer. Falls to 0 at QUESTION_MS. */
export const MAX_SPEED_BONUS = 500;

export const MAX_NAME_LENGTH = 20;

export const MAX_PLAYERS = 30;

/** One sitting. Refreshed on each write so a finished game ages out. */
export const STATE_TTL_SECONDS = 60 * 60 * 24 * 2;

export const PLAYER_STORAGE_KEY = "winter-trivia-player-id:v1";

export const HOST_STORAGE_KEY = "winter-games-host-code:v1";

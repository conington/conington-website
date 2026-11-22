/**
 * Which game the one player link (/winter-games/play) shows right now.
 * The host flips it from /winter-games/host. Bingo is not here on purpose:
 * it stays standalone at its own links.
 */
export const PLAY_GAMES = ["waiting", "board", "trivia", "doodles"] as const;
export type PlayGame = (typeof PLAY_GAMES)[number];

export type PlayState = { active: PlayGame; revision: number; changedAt: number };

export const PLAY_LABELS: Record<PlayGame, string> = {
  waiting: "Waiting room",
  board: "Race to the North Pole",
  trivia: "Holiday Trivia",
  doodles: "Holiday Doodles",
};

export function isPlayGame(value: unknown): value is PlayGame {
  return typeof value === "string" && (PLAY_GAMES as readonly string[]).includes(value);
}

export function freshPlay(): PlayState {
  return { active: "waiting", revision: 0, changedAt: 0 };
}

export function isPlayState(value: unknown): value is PlayState {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return isPlayGame(v.active) && typeof v.revision === "number" && typeof v.changedAt === "number";
}

/** Switching to the game that is already on is a no-op, so double clicks are safe. */
export function setActive(state: PlayState, active: unknown, now: number): PlayState {
  if (!isPlayGame(active)) throw new PlayError("Pick one of the games.");
  if (state.active === active) return state;
  return { active, revision: state.revision + 1, changedAt: now };
}

export class PlayError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "PlayError";
    this.status = status;
  }
}

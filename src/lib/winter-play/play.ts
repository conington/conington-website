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
  board: "Sleigh Kart",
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

export const SLEIGH_KART_EMPTY_LINE = "Nobody yet. Share the join link.";
export const SLEIGH_KART_CANT_JOIN_YET = "Players can't join yet. Click Sleigh Kart above.";

/** Empty-lobby copy on the Sleigh Kart host card. Players cannot join until that game is on. */
export function sleighKartLobbyEmptyLine(active: PlayGame | null): string {
  return active != null && active !== "board" ? SLEIGH_KART_CANT_JOIN_YET : SLEIGH_KART_EMPTY_LINE;
}

/** The Sleigh Kart button in the Now playing bar glows only while the waiting room is on. */
export function sleighKartBarShouldGlow(active: PlayGame | null): boolean {
  return active === "waiting";
}

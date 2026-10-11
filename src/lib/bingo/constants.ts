export const MAX_NAME_LENGTH = 20;

/** A work team, plus a little room for nicknames. */
export const MAX_PLAYERS = 80;

/** All-day party. Refreshed on each read and write so an active fair stays up. */
export const STATE_TTL_SECONDS = 60 * 60 * 24 * 3;

export const PLAYER_STORAGE_KEY = "bingo-player-id:v1";

export const SEAT_STORAGE_KEY = "bingo-seat:v1";

/** Players are not waiting on a live call, so the poll stays slow. */
export const PLAYER_POLL_MS = 8_000;

export const HOST_POLL_MS = 3_000;

/** One prompt, one round. Shown to players and the host. */
export const PROMPT = "A ghost on vacation";

/** Drawing stays open this long. The clock is the server's, not the phone's. */
export const DRAWING_MS = 120_000;

/** Uploads may arrive a few seconds after the clock hits zero. */
export const GRACE_MS = 5_000;

export const POINTS_PER_VOTE = 100;

export const MAX_NAME_LENGTH = 20;

/** Room size for a video call. Layouts still work with fewer. */
export const MAX_PLAYERS = 25;

/** Refreshed on each write so a finished game ages out. */
export const STATE_TTL_SECONDS = 60 * 60 * 24;

/** Decoded image cap. Clients aim much smaller. */
export const MAX_IMAGE_BYTES = 150 * 1024;

export const PLAYER_STORAGE_KEY = "monster-doodles-player-id:v1";

export const PLAYER_NAME_STORAGE_KEY = "monster-doodles-player-name:v1";

export const HOST_STORAGE_KEY = "monster-doodles-host-code:v1";

export const POLL_MS = 1500;

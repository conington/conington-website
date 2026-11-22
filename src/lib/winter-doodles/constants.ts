/** One prompt per round, in this order. A new round moves to the next one. */
export const PROMPTS = [
  "Rudolph on vacation",
  "A snowman at the beach",
  "Santa's sleigh with a flat tire",
  "A penguin opening a gift",
  "An elf on a coffee break",
  "A gingerbread house with a pool",
  "A reindeer learning to ski",
  "A polar bear in a holiday sweater",
] as const;

/** Drawing stays open this long. The clock is the server's, not the browser's. */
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

export const PLAYER_STORAGE_KEY = "winter-doodles-player-id:v1";

export const PLAYER_NAME_STORAGE_KEY = "winter-doodles-player-name:v1";

export const HOST_STORAGE_KEY = "winter-games-host-code:v1";

export const POLL_MS = 1500;

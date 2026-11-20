export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS = 16;
export const POLL_MS = 1000;
export const STATE_TTL_SECONDS = 60 * 60 * 24;
export const ENDED_TTL_SECONDS = 60 * 60 * 24;
export const JEOPARDY_MS = 20_000;
export const SURVEY_GUESS_MS = 30_000;
export const DRAW_MS = 90_000;
export const VOTE_MS = 30_000;
export const RACE_CHALLENGE_MS = 20_000;
export const DRAW_GRACE_MS = 5_000;
export const MAX_DRAWING_CHARS = 80_000;

export const PLAYER_STORAGE_KEY = "winter-games-player:v1";
export const BINGO_STORAGE_KEY = "winter-games-bingo:v1";
export const MAX_TEAM_LENGTH = 24;

export type TeamId = string;

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 5;
export const DEFAULT_TEAM_COUNT = 2;

export const PUBLIC_JOIN_ADDRESS = "conington.org/winter-games";

/** Fixed team ids. Team names are only labels, so a name like "constructor" can never become a map key. */
export const TEAM_IDS = ["t1", "t2", "t3", "t4", "t5"] as const;

export const DEFAULT_TEAM_NAMES = ["Team Frostbite", "Team Jingle", "Team Snowdrift", "Team Icicle", "Team Cocoa"] as const;

/** Five team colors. No yellow. */
export const TEAM_COLORS = [
  { color: "#5bc8f5", ink: "#16131a" },
  { color: "#e1063a", ink: "#ffffff" },
  { color: "#1aaa55", ink: "#16131a" },
  { color: "#8a3ffc", ink: "#ffffff" },
  { color: "#ff4fa3", ink: "#16131a" },
] as const;

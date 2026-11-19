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
export const HOST_STORAGE_KEY = "winter-games-host-code:v1";
export const BINGO_STORAGE_KEY = "winter-games-bingo:v1";
export const HOST_CODE_HEADER = "x-winter-games-host-code";

export const TEAMS = ["snowflake", "mitten", "pinecone"] as const;
export type TeamId = (typeof TEAMS)[number];

export const TEAM_META: Record<TeamId, { name: string; color: string; icon: string; label: string }> = {
  snowflake: { name: "Team Snowflake", color: "#d7e7ee", icon: "❄", label: "Snowflake" },
  mitten: { name: "Team Mitten", color: "#e24b5a", icon: "▣", label: "Mitten" },
  pinecone: { name: "Team Pinecone", color: "#2f6b4f", icon: "▲", label: "Pinecone" },
};

export type PlayerCell = {
  index: number;
  word: string | null;
  free: boolean;
  marked: boolean;
};

export type PlayerSeat = {
  name: string;
  cells: PlayerCell[];
  lineReady: boolean;
  bingo: { at: number; line: string } | null;
};

/** What a player may see. Clues and called words stay off this object. */
export type PlayerView = {
  revision: number;
  playerCount: number;
  you: PlayerSeat | null;
};

export type HostWord = {
  id: number;
  word: string;
  clue: string;
  calledAt: number | null;
};

export type HostBingo = {
  name: string;
  at: number;
  line: string;
};

export type HostView = {
  revision: number;
  playerCount: number;
  calledCount: number;
  remainingCount: number;
  words: HostWord[];
  winners: HostBingo[];
  failedClaims: HostBingo[];
};

export type HostActionName = "call" | "uncall" | "clear-called" | "reset";

export type ClaimResponse = {
  confirmed: boolean;
  message: string;
  view: PlayerView;
};

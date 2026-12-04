export type Phase = "lobby" | "drawing" | "voting" | "results" | "podium";

export type Role = "player" | "spectator";

export type GalleryCard = {
  drawingId: string;
  isYours: boolean;
  /** Null until results, so a screen share can't pair names to doodles. */
  artist: string | null;
  votes: number | null;
  points: number | null;
};

export type WinnerCard = {
  drawingId: string;
  artist: string;
  votes: number;
  points: number;
  isYours: boolean;
};

export type RankedPlayer = {
  rank: number;
  name: string;
  score: number;
  votes: number;
  isYou: boolean;
};

export type PlayerSelf = {
  id: string;
  name: string;
  role: Role;
  score: number;
  submitted: boolean;
  voted: boolean;
  drawingId: string | null;
};

export type PlayerView = {
  revision: number;
  phase: Phase;
  prompt: string;
  serverNow: number;
  drawingStartedAt: number | null;
  durationMs: number;
  graceMs: number;
  remainingMs: number | null;
  playerCount: number;
  spectatorCount: number;
  drawingCount: number;
  voteCount: number;
  you: PlayerSelf | null;
  roster: { name: string; spectator: boolean }[];
  gallery: GalleryCard[] | null;
  winners: WinnerCard[] | null;
  podium: { places: RankedPlayer[]; everyone: RankedPlayer[] } | null;
};

export type HostPlayer = {
  name: string;
  spectator: boolean;
  score: number;
  submitted: boolean;
  voted: boolean;
};

export type HostView = {
  revision: number;
  phase: Phase;
  prompt: string;
  serverNow: number;
  drawingStartedAt: number | null;
  durationMs: number;
  graceMs: number;
  remainingMs: number | null;
  playerCount: number;
  spectatorCount: number;
  drawingCount: number;
  voteCount: number;
  players: HostPlayer[];
  gallery: GalleryCard[] | null;
  winners: WinnerCard[] | null;
  podium: { places: RankedPlayer[]; everyone: RankedPlayer[] } | null;
};

export type HostActionName = "start" | "next" | "reveal" | "reset" | "again";

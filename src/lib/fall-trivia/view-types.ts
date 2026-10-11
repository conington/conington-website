export type Phase = "lobby" | "question" | "reveal" | "wager" | "podium";

export type Scoring = "speed" | "wager";

export type RankedPlayer = {
  rank: number;
  name: string;
  score: number;
  isYou: boolean;
};

export type PublicQuestion = {
  category: string;
  prompt: string | null;
  options: string[] | null;
};

export type RevealInfo = {
  correctIndex: number;
  funFact: string;
};

export type PlayerSelf = {
  id: string;
  name: string;
  score: number;
  answerIndex: number | null;
  wager: number | null;
  /** Points from the round that was just revealed. Null until then. */
  points: number | null;
  /** Speed-bonus portion of `points` on a normal question. Null on the wager. */
  speedBonus: number | null;
  /** Null until the host reveals, so a wrong guess is not announced early. */
  correct: boolean | null;
};

export type PlayerView = {
  revision: number;
  phase: Phase;
  questionNumber: number | null;
  questionCount: number;
  scoring: Scoring | null;
  serverNow: number;
  questionStartedAt: number | null;
  durationMs: number;
  remainingMs: number | null;
  question: PublicQuestion | null;
  you: PlayerSelf | null;
  playerCount: number;
  roster: { name: string }[];
  answerCount: number;
  wagerCount: number;
  reveal: RevealInfo | null;
  leaderboard: RankedPlayer[] | null;
  podium: { places: RankedPlayer[]; everyone: RankedPlayer[] } | null;
};

export type HostPlayer = {
  name: string;
  score: number;
  answered: boolean;
  wager: number | null;
  points: number | null;
  correct: boolean | null;
};

export type HostView = {
  revision: number;
  phase: Phase;
  questionNumber: number | null;
  questionCount: number;
  scoring: Scoring | null;
  serverNow: number;
  questionStartedAt: number | null;
  durationMs: number;
  remainingMs: number | null;
  question: PublicQuestion | null;
  playerCount: number;
  answerCount: number;
  wagerCount: number;
  players: HostPlayer[];
  reveal: RevealInfo | null;
  leaderboard: RankedPlayer[] | null;
  podium: { places: RankedPlayer[]; everyone: RankedPlayer[] } | null;
};

export type HostActionName =
  | "start"
  | "next"
  | "reveal"
  | "reset"
  | "open-wager"
  | "show-question";

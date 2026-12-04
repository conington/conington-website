import { DRAWING_MS, GRACE_MS, POINTS_PER_VOTE } from "./constants";
import type { GameState, Player } from "./logic";
import { podiumPlaces, promptFor, rankedPlayers, voteCounts } from "./logic";
import type {
  GalleryCard,
  HostPlayer,
  HostView,
  PlayerSelf,
  PlayerView,
  WinnerCard,
} from "./view-types";

function namesRevealed(state: GameState): boolean {
  return state.phase === "results" || state.phase === "podium";
}

function remainingMs(state: GameState, now: number): number | null {
  if (state.phase !== "drawing" || state.drawingStartedAt == null) return null;
  return Math.max(0, state.drawingStartedAt + DRAWING_MS - now);
}

function counts(state: GameState) {
  const players = state.players.filter((player) => player.role === "player");
  return {
    playerCount: players.length,
    spectatorCount: state.players.length - players.length,
    drawingCount: players.filter((player) => state.drawings[player.id]).length,
    voteCount: players.filter((player) => state.votes[player.id]).length,
  };
}

function galleryFor(state: GameState, youId: string | null): GalleryCard[] | null {
  if (state.phase === "lobby" || state.phase === "drawing") return null;
  const reveal = namesRevealed(state);
  const countsByPlayer = reveal ? voteCounts(state) : null;
  const byDrawing = new Map<string, { playerId: string }>();
  for (const [playerId, meta] of Object.entries(state.drawings)) {
    byDrawing.set(meta.drawingId, { playerId });
  }
  const cards: GalleryCard[] = [];
  for (const drawingId of state.galleryOrder) {
    const found = byDrawing.get(drawingId);
    if (!found) continue;
    const player = state.players.find((entry) => entry.id === found.playerId);
    const votes = countsByPlayer?.get(found.playerId) ?? 0;
    cards.push({
      drawingId,
      isYours: youId != null && found.playerId === youId,
      artist: reveal ? (player?.name ?? "Someone") : null,
      votes: reveal ? votes : null,
      points: reveal ? votes * POINTS_PER_VOTE : null,
    });
  }
  return cards;
}

function winnersFor(state: GameState, youId: string | null): WinnerCard[] | null {
  if (!namesRevealed(state)) return null;
  const gallery = galleryFor(state, youId) ?? [];
  const drawn = gallery.filter((card) => card.artist != null);
  if (drawn.length === 0) return [];
  const max = Math.max(...drawn.map((card) => card.votes ?? 0));
  return drawn
    .filter((card) => (card.votes ?? 0) === max)
    .map((card) => ({
      drawingId: card.drawingId,
      artist: card.artist ?? "Someone",
      votes: card.votes ?? 0,
      points: card.points ?? 0,
      isYours: card.isYours,
    }));
}

function podiumFor(state: GameState, youId: string | null) {
  if (state.phase !== "podium") return null;
  const everyone = rankedPlayers(state.players, youId);
  return { places: podiumPlaces(everyone), everyone };
}

function selfView(state: GameState, player: Player | undefined): PlayerSelf | null {
  if (!player) return null;
  return {
    id: player.id,
    name: player.name,
    role: player.role,
    score: player.score,
    submitted: Boolean(state.drawings[player.id]),
    voted: Boolean(state.votes[player.id]),
    drawingId: state.drawings[player.id]?.drawingId ?? null,
  };
}

function shared(state: GameState, now: number, youId: string | null) {
  return {
    revision: state.revision,
    phase: state.phase,
    prompt: promptFor(state),
    serverNow: now,
    drawingStartedAt: state.phase === "drawing" ? state.drawingStartedAt : null,
    durationMs: DRAWING_MS,
    graceMs: GRACE_MS,
    remainingMs: remainingMs(state, now),
    ...counts(state),
    gallery: galleryFor(state, youId),
    winners: winnersFor(state, youId),
    podium: podiumFor(state, youId),
  };
}

export function playerView(state: GameState, playerId: string | null, now: number): PlayerView {
  const player = playerId ? state.players.find((entry) => entry.id === playerId) : undefined;
  return {
    ...shared(state, now, player?.id ?? null),
    you: selfView(state, player),
    roster: state.players.map((entry) => ({
      name: entry.name,
      spectator: entry.role === "spectator",
    })),
  };
}

export function hostView(state: GameState, now: number): HostView {
  const players: HostPlayer[] = state.players.map((player) => ({
    name: player.name,
    spectator: player.role === "spectator",
    score: player.score,
    submitted: Boolean(state.drawings[player.id]),
    voted: Boolean(state.votes[player.id]),
  }));
  return { ...shared(state, now, null), players };
}

import type { GameState } from "./logic";
import { lineLabel, markedLines } from "./logic";
import { CARD_CELLS, FREE_INDEX } from "./lines";
import { WORD_POOL_SIZE, WORDS } from "./words";
import type { HostView, PlayerCell, PlayerView } from "./view-types";

/**
 * Player payload. Built field by field so a clue cannot ride along on a spread.
 */
export function playerView(state: GameState, playerId: string | null): PlayerView {
  const player = playerId ? state.players.find((entry) => entry.id === playerId) : undefined;
  return {
    revision: state.revision,
    playerCount: state.players.length,
    you: player
      ? {
          name: player.name,
          cells: player.cells.map((wordId, index) => cellFor(wordId, player.marks[index] === true, index)),
          lineReady: markedLines(player).length > 0,
          bingo: player.bingo ? { at: player.bingo.at, line: lineLabel(player.bingo.line) } : null,
        }
      : null,
  };
}

export function hostView(state: GameState): HostView {
  const calledAt = new Map(state.called.map((entry) => [entry.wordId, entry.calledAt]));
  const winners = state.players
    .filter((player) => player.bingo != null)
    .map((player) => ({
      name: player.name,
      at: player.bingo?.at ?? 0,
      line: player.bingo ? lineLabel(player.bingo.line) : "",
    }))
    .sort((a, b) => a.at - b.at || a.name.localeCompare(b.name));
  const failedClaims = state.claims
    .filter((claim) => !claim.ok)
    .map((claim) => ({ name: claim.name, at: claim.at, line: lineLabel(claim.line) }));
  return {
    revision: state.revision,
    playerCount: state.players.length,
    calledCount: state.called.length,
    remainingCount: WORD_POOL_SIZE - state.called.length,
    words: WORDS.map((entry) => ({
      id: entry.id,
      word: entry.word,
      clue: entry.clue,
      calledAt: calledAt.get(entry.id) ?? null,
    })),
    winners,
    failedClaims,
  };
}

function cellFor(wordId: number | null, marked: boolean, index: number): PlayerCell {
  if (index === FREE_INDEX || wordId == null) {
    return { index, word: null, free: true, marked: true };
  }
  const word = WORDS[wordId]?.word;
  if (!word || index < 0 || index >= CARD_CELLS) {
    return { index, word: null, free: true, marked: true };
  }
  return { index, word, free: false, marked };
}

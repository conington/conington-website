import { BoardError, needsTick, tick, type BoardState } from "./logic";

export type BoardStore = {
  read: () => Promise<BoardState>;
  mutate: (fn: (state: BoardState) => BoardState) => Promise<BoardState>;
};

/**
 * Players' screens leave timers to the big screen. Only if a deadline is this far gone (no big
 * screen open, say) does a player's poll settle it, so a round never sticks.
 */
export const PLAYER_SETTLE_LAG_MS = 1_500;

/**
 * What a screen's poll sees. Timers are settled in one place: the big screen's poll (`settle`).
 * Players' polls only read, unless a deadline is long past. Many screens poll at once, so:
 * - inside the write the tick runs only if the freshly loaded state still needs it (the first
 *   poll settles the timer; the rest find nothing to do and write nothing);
 * - if the board is busy, the poll answers with the state it already read instead of an error,
 *   and a later poll settles the timer.
 */
export async function pollBoard(store: BoardStore, now: number, options: { settle?: boolean } = {}): Promise<BoardState> {
  const settle = options.settle ?? true;
  const state = await store.read();
  if (!needsTick(state, settle ? now : now - PLAYER_SETTLE_LAG_MS)) return state;
  try {
    return await store.mutate((current) => (needsTick(current, now) ? tick(current, now) : current));
  } catch (error) {
    if (error instanceof BoardError) return state;
    throw error;
  }
}

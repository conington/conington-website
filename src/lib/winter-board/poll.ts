import { BoardError, needsTick, tick, type BoardState } from "./logic";

export type BoardStore = {
  read: () => Promise<BoardState>;
  mutate: (fn: (state: BoardState) => BoardState) => Promise<BoardState>;
};

/**
 * What a screen's poll sees. Timers are settled on the server: when a deadline has passed, the
 * poll settles it under the lock. Many screens poll at once, so:
 * - inside the lock the tick runs only if the freshly loaded state still needs it (the first
 *   poll settles the timer; the rest find nothing to do and write nothing);
 * - if the lock is busy, the poll answers with the state it already read instead of an error,
 *   and a later poll settles the timer.
 */
export async function pollBoard(store: BoardStore, now: number): Promise<BoardState> {
  const state = await store.read();
  if (!needsTick(state, now)) return state;
  try {
    return await store.mutate((current) => (needsTick(current, now) ? tick(current, now) : current));
  } catch (error) {
    if (error instanceof BoardError) return state;
    throw error;
  }
}

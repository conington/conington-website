import { applyPlayerMove, BoardError, boardView } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/**
 * A player's move: { playerId, round, choice?: "up"|"hold"|"down", useItem?: boolean,
 * steer?: -1|1, lane?: 0|1|2, route?: "short"|"safe", throwAt?: playerId, duck?: true, vote?: playerId }.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const body = await readRecord(request);
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new BoardError("Join the game first.");
    const acts = ["choice", "useItem", "steer", "lane", "route", "throwAt", "duck", "vote"].filter((k) => body[k] !== undefined);
    if (acts.length === 0) throw new BoardError("Pick SPEED UP, HOLD or SLOW DOWN.");
    const now = Date.now();
    const state = await mutateBoard((current) => applyPlayerMove(current, playerId, body, { now }));
    return boardView(state, playerId, now);
  });
}

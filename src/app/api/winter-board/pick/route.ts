import { BoardError, boardView, pick, tick, armItem } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/** A player's move for this round: { playerId, round, choice?: "up"|"hold"|"down", useItem?: boolean }. */
export async function POST(request: Request) {
  return handle(async () => {
    const body = await readRecord(request);
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new BoardError("Join the game first.");
    if (body.choice === undefined && body.useItem === undefined) throw new BoardError("Pick SPEED UP, HOLD or SLOW DOWN.");
    const now = Date.now();
    const state = await mutateBoard((current) => {
      let next = tick(current, now);
      if (body.useItem !== undefined) next = armItem(next, playerId, body.useItem, body.round, { now });
      if (body.choice !== undefined) next = pick(next, playerId, body.choice, body.round, { now });
      return next;
    });
    return boardView(state, playerId, now);
  });
}

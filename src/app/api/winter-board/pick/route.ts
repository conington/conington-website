import { applyPlayerMove, BoardError, boardView } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/** A player's roll: { playerId, round, roll: true }. */
export async function POST(request: Request) {
  return handle(async () => {
    const body = await readRecord(request);
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new BoardError("Join the game first.");
    if (body.throw === true || body.choice === "throw" || body.use !== undefined) {
      const now = Date.now();
      const state = await mutateBoard((current) => applyPlayerMove(current, playerId, body, { now }));
      return boardView(state, playerId, now);
    }
    if (body.roll !== true && body.roll !== 1 && body.choice !== "roll") throw new BoardError("Click Roll when it's your turn.");
    const now = Date.now();
    const state = await mutateBoard((current) => applyPlayerMove(current, playerId, body, { now }));
    return boardView(state, playerId, now);
  });
}

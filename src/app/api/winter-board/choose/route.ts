import { BoardError, boardView, chooseRoute, tick } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readRecord(request);
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new BoardError("Join the game first.");
    const now = Date.now();
    const state = await mutateBoard((current) => chooseRoute(tick(current, now), playerId, body.route, { now, step: body.step }));
    return boardView(state, playerId, now);
  });
}

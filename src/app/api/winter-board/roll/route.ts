import { BoardError, boardView, roll } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const playerId = playerIdFrom((await readRecord(request)).playerId);
    if (!playerId) throw new BoardError("Join the game first.");
    const state = await mutateBoard((current) => roll(current, playerId));
    return boardView(state, playerId);
  });
}

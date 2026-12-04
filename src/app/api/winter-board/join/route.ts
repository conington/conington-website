import { boardView, joinBoard } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readRecord(request);
    const playerId = playerIdFrom(body.playerId) ?? crypto.randomUUID();
    const state = await mutateBoard((current) => joinBoard(current, { playerId, name: body.name, tree: body.tree }, Date.now()));
    return { playerId, view: boardView(state, playerId, Date.now()) };
  });
}

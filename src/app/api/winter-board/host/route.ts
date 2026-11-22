import { applyHost, boardView, parseHostAction } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

// The board host has no host code, by request. Anyone with the host link can run the board.
export async function POST(request: Request) {
  return handle(async () => {
    const action = parseHostAction(await readRecord(request));
    const state = await mutateBoard((current) => applyHost(current, action));
    return boardView(state, null);
  });
}

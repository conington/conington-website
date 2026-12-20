import { applyHost, BoardError, boardView, parseHostAction, tick } from "@/lib/winter-board/logic";
import { checkWinterHost } from "@/lib/winter-host-code";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

// Running the board needs the Winter Games host code.
export async function POST(request: Request) {
  return handle(async () => {
    const host = checkWinterHost(request);
    if (!host.ok) throw new BoardError(host.message, host.status);
    const action = parseHostAction(await readRecord(request));
    const now = Date.now();
    const state = await mutateBoard((current) => applyHost(tick(current, now), action, { now }));
    return boardView(state, null, now);
  });
}

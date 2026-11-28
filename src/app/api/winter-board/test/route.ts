import { applyTest, BoardError, boardView, tick } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { testModeAllowed } from "@/lib/winter-board/test-mode";
import { handle, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/**
 * Preview and local only: { what: snowball, shield, shortcut-win, shortcut-spin, fork, boost, finish, or an event, targetId? }.
 * In production this does nothing (and says so); the board is never touched.
 */
export async function POST(request: Request) {
  return handle(async () => {
    if (!testModeAllowed()) throw new BoardError("Test mode is off on the live site.", 403);
    const body = await readRecord(request);
    const now = Date.now();
    const state = await mutateBoard((current) => applyTest(tick(current, now), body.what, { now, allowed: testModeAllowed(), targetId: body.targetId }));
    return boardView(state, null, now);
  });
}

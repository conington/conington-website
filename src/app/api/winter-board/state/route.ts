import { boardView, needsTick, tick } from "@/lib/winter-board/logic";
import { mutateBoard, readBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const playerId = playerIdFrom(new URL(request.url).searchParams.get("p"));
    const now = Date.now();
    let state = await readBoard();
    // Timers are settled on the server: the first screen to look after a deadline closes it, under the lock.
    if (needsTick(state, now)) state = await mutateBoard((current) => tick(current, now));
    return boardView(state, playerId, now);
  });
}

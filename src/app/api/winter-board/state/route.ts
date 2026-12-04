import { boardView } from "@/lib/winter-board/logic";
import { pollBoard } from "@/lib/winter-board/poll";
import { mutateBoard, readBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const params = new URL(request.url).searchParams;
    const playerId = playerIdFrom(params.get("p"));
    const now = Date.now();
    // The big screen (?h=1) settles timers. Players' polls only read, unless a deadline is long
    // past (no big screen open), so they never queue up for the same write.
    const state = await pollBoard({ read: readBoard, mutate: mutateBoard }, now, { settle: params.get("h") === "1" });
    return boardView(state, playerId, now);
  });
}

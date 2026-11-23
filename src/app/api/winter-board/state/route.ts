import { boardView } from "@/lib/winter-board/logic";
import { pollBoard } from "@/lib/winter-board/poll";
import { mutateBoard, readBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const playerId = playerIdFrom(new URL(request.url).searchParams.get("p"));
    const now = Date.now();
    // The first screen to look after a deadline settles it under the lock. A busy lock is not an
    // error for a poll: it answers with the state it read, and the next poll tries again.
    const state = await pollBoard({ read: readBoard, mutate: mutateBoard }, now);
    return boardView(state, playerId, now);
  });
}

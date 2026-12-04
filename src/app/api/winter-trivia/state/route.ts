import { playerView } from "@/lib/winter-trivia/views";
import { readGame } from "@/lib/winter-trivia/store";
import { handle, playerIdFrom } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const url = new URL(request.url);
    const playerId = playerIdFrom(url.searchParams.get("playerId"));
    const state = await readGame();
    return playerView(state, playerId, Date.now());
  });
}

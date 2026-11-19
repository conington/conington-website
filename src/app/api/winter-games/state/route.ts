import { readGame } from "@/lib/winter-games/store";
import { playerView } from "@/lib/winter-games/views";
import { handle, playerIdFrom } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const url = new URL(request.url);
    const state = await readGame();
    return playerView(state, Date.now(), playerIdFrom(url.searchParams.get("playerId")));
  });
}

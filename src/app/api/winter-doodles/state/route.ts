import { playerView } from "@/lib/winter-doodles/views";
import { readGame } from "@/lib/winter-doodles/store";
import { handle, idFrom } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const url = new URL(request.url);
    const playerId = idFrom(url.searchParams.get("playerId"));
    const state = await readGame();
    return playerView(state, playerId, Date.now());
  });
}

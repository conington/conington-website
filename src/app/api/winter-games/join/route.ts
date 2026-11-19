import { GameError } from "@/lib/winter-games/errors";
import { joinPlayer } from "@/lib/winter-games/logic";
import { mutateGame } from "@/lib/winter-games/store";
import { playerView } from "@/lib/winter-games/views";
import { asRecord, handle, playerIdFrom, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new GameError("That request didn't look right.", 400);
    const now = Date.now();
    return mutateGame((state) => {
      const next = joinPlayer(state, playerId, String(body.nickname ?? ""), String(body.team ?? ""));
      return { state: next, value: playerView(next, now, playerId) };
    });
  });
}

import { GameError } from "@/lib/monster-doodles/errors";
import { submitVote } from "@/lib/monster-doodles/logic";
import { mutateGame } from "@/lib/monster-doodles/store";
import { playerView } from "@/lib/monster-doodles/views";
import { asRecord, handle, idFrom, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = idFrom(body.playerId);
    const drawingId = idFrom(body.drawingId);
    if (!playerId) throw new GameError("Join the game before you do that.", 400);
    if (!drawingId) throw new GameError("That doodle isn't in the gallery.", 400);
    const now = Date.now();
    return mutateGame((state) => {
      const next = submitVote(state, playerId, drawingId);
      return { state: next, value: { view: playerView(next, playerId, now) } };
    });
  });
}

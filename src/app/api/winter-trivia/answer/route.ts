import { GameError } from "@/lib/winter-trivia/errors";
import { submitAnswer } from "@/lib/winter-trivia/logic";
import { mutateGame } from "@/lib/winter-trivia/store";
import { playerView } from "@/lib/winter-trivia/views";
import { asRecord, handle, playerIdFrom, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new GameError("Join the game before you answer.", 400);
    if (typeof body.optionIndex !== "number") {
      throw new GameError("Pick one of the four answers.", 400);
    }
    const optionIndex = body.optionIndex;
    const now = Date.now();
    return mutateGame((state) => {
      const next = submitAnswer(state, playerId, optionIndex, now);
      return { state: next, value: { view: playerView(next, playerId, now) } };
    });
  });
}

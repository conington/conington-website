import { GameError } from "@/lib/winter-trivia/errors";
import { submitWager } from "@/lib/winter-trivia/logic";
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
    if (!playerId) throw new GameError("Join the game before you wager.", 400);
    if (typeof body.amount !== "number") {
      throw new GameError("Wager a whole number of points, 0 or more.", 400);
    }
    const amount = body.amount;
    const now = Date.now();
    return mutateGame((state) => {
      const next = submitWager(state, playerId, amount);
      return { state: next, value: { view: playerView(next, playerId, now) } };
    });
  });
}

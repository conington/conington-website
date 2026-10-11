import { GameError } from "@/lib/bingo/errors";
import { markCell } from "@/lib/bingo/logic";
import { mutateGame } from "@/lib/bingo/store";
import { playerView } from "@/lib/bingo/views";
import { asRecord, handle, readBody, requirePlayerId } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = requirePlayerId(body.playerId);
    if (typeof body.index !== "number" || !Number.isInteger(body.index)) {
      throw new GameError("That square isn't on the card.", 400);
    }
    if (typeof body.marked !== "boolean") {
      throw new GameError("That request didn't look right.", 400);
    }
    const index = body.index;
    const marked = body.marked;
    return mutateGame((state) => {
      const next = markCell(state, playerId, index, marked);
      return { state: next, value: { view: playerView(next, playerId) } };
    });
  });
}

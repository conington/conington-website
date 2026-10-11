import { claimBingo } from "@/lib/bingo/logic";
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
    const now = Date.now();
    return mutateGame((state) => {
      const result = claimBingo(state, playerId, now);
      return {
        state: result.state,
        value: {
          confirmed: result.confirmed,
          message: result.message,
          view: playerView(result.state, playerId),
        },
      };
    });
  });
}

import { GameError } from "@/lib/winter-trivia/errors";
import { leavePlayer } from "@/lib/winter-trivia/logic";
import { mutateGame } from "@/lib/winter-trivia/store";
import { asRecord, handle, playerIdFrom, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new GameError("You're not in this game.", 400);
    await mutateGame((state) => {
      const next = leavePlayer(state, playerId);
      return { state: next, value: { ok: true as const } };
    });
    return { ok: true as const };
  });
}

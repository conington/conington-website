import { GameError } from "@/lib/monster-doodles/errors";
import { leavePlayer } from "@/lib/monster-doodles/logic";
import { mutateGame } from "@/lib/monster-doodles/store";
import { asRecord, handle, idFrom, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = idFrom(body.playerId);
    if (!playerId) throw new GameError("You're not in this game.", 400);
    await mutateGame((state) => {
      const drawingId = state.drawings[playerId]?.drawingId;
      const next = leavePlayer(state, playerId);
      return {
        state: next,
        value: { ok: true as const },
        deleteImageIds: drawingId ? [drawingId] : [],
      };
    });
    return { ok: true as const };
  });
}

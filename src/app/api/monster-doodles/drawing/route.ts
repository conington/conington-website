import { GameError } from "@/lib/monster-doodles/errors";
import { parseImage } from "@/lib/monster-doodles/images";
import { submitDrawing } from "@/lib/monster-doodles/logic";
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
    if (!playerId) throw new GameError("Join the game before you do that.", 400);
    const image = parseImage(body.image);
    const drawingId = crypto.randomUUID();
    const now = Date.now();
    return mutateGame((state) => {
      const next = submitDrawing(state, playerId, drawingId, image.bytes.length, now);
      return {
        state: next,
        value: { view: playerView(next, playerId, now) },
        saveImages: [{ id: drawingId, image }],
      };
    });
  });
}

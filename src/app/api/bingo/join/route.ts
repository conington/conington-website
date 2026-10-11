import { joinPlayer } from "@/lib/bingo/logic";
import { mutateGame } from "@/lib/bingo/store";
import { playerView } from "@/lib/bingo/views";
import { GameError } from "@/lib/bingo/errors";
import { asRecord, handle, playerIdFrom, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

function unit(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return (buffer[0] ?? 0) / 4294967296;
}

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const name = typeof body.name === "string" ? body.name : "";
    let playerId: string;
    if (body.playerId == null) {
      playerId = crypto.randomUUID();
    } else {
      const parsed = playerIdFrom(body.playerId);
      if (!parsed) throw new GameError("That seat id doesn't look right.", 400);
      playerId = parsed;
    }
    const now = Date.now();
    return mutateGame((state) => {
      const next = joinPlayer(state, name, now, playerId, unit);
      return { state: next, value: { playerId, view: playerView(next, playerId) } };
    });
  });
}

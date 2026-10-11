import { leavePlayer } from "@/lib/bingo/logic";
import { mutateGame } from "@/lib/bingo/store";
import { asRecord, handle, readBody, requirePlayerId } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = requirePlayerId(body.playerId);
    await mutateGame((state) => {
      const next = leavePlayer(state, playerId);
      return { state: next, value: { ok: true as const } };
    });
    return { ok: true as const };
  });
}

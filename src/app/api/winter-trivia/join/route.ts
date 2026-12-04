import { joinPlayer } from "@/lib/winter-trivia/logic";
import { mutateGame } from "@/lib/winter-trivia/store";
import { playerView } from "@/lib/winter-trivia/views";
import { asRecord, handle, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const name = typeof body.name === "string" ? body.name : "";
    const now = Date.now();
    const playerId = crypto.randomUUID();
    return mutateGame((state) => {
      const next = joinPlayer(state, name, now, playerId);
      return {
        state: next,
        value: { playerId, view: playerView(next, playerId, now) },
      };
    });
  });
}

import { GameError } from "@/lib/winter-games/errors";
import { applyHostAction, type HostAction } from "@/lib/winter-games/logic";
import { clearing, mutateGame, readGame } from "@/lib/winter-games/store";
import { hostView } from "@/lib/winter-games/views";
import { asRecord, handle, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET() {
  return handle(async () => {
    return hostView(await readGame(), Date.now());
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    if (typeof body.type !== "string") throw new GameError("Unknown host action.", 400);
    const action = body as HostAction;
    const now = Date.now();
    if (action.type === "end") {
      return mutateGame((state) => {
        const outcome = clearing(state);
        return { ...outcome, value: hostView(outcome.state, now) };
      });
    }
    return mutateGame((state) => {
      const next = applyHostAction(state, action, now);
      return { state: next, value: hostView(next, now) };
    });
  });
}

import { GameError } from "@/lib/winter-doodles/errors";
import { assertHostCode, hostCodeFrom } from "@/lib/winter-doodles/host-code";
import { applyHostAction, imageIds, isHostAction } from "@/lib/winter-doodles/logic";
import { mutateGame, readGame } from "@/lib/winter-doodles/store";
import { hostView } from "@/lib/winter-doodles/views";
import { asRecord, handle, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    assertHostCode(hostCodeFrom(request));
    const state = await readGame();
    return hostView(state, Date.now());
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    assertHostCode(hostCodeFrom(request));
    const body = asRecord(await readBody(request));
    if (!isHostAction(body.action)) {
      throw new GameError("Unknown host action.", 400);
    }
    const action = body.action;
    const now = Date.now();
    return mutateGame((state) => {
      const deleteImageIds = action === "reset" ? imageIds(state) : [];
      const next = applyHostAction(state, action, now);
      return { state: next, value: { view: hostView(next, now) }, deleteImageIds };
    });
  });
}

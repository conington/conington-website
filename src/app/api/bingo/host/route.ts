import { GameError } from "@/lib/bingo/errors";
import { applyHostAction, isHostAction } from "@/lib/bingo/logic";
import { mutateGame, readGame } from "@/lib/bingo/store";
import { hostView } from "@/lib/bingo/views";
import { assertHostCode, hostCodeFrom } from "@/lib/fall-fest/host-code";
import { asRecord, handle, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    assertHostCode(hostCodeFrom(request));
    const state = await readGame();
    return hostView(state);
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
    const wordId = wordIdFrom(body.wordId);
    const now = Date.now();
    return mutateGame((state) => {
      const next = applyHostAction(state, action, wordId, now);
      return { state: next, value: { view: hostView(next) } };
    });
  });
}

function wordIdFrom(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new GameError("Pick a word from the list.", 400);
  }
  return value;
}

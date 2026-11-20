import { GameError } from "@/lib/winter-games/errors";
import {
  leavePlayer,
  rollForPlayer,
  setOptOut,
  submitDrawing,
  submitGuess,
  submitJeopardy,
  submitRaceAnswer,
  submitSurvey,
  submitVote,
} from "@/lib/winter-games/logic";
import { mutateGame } from "@/lib/winter-games/store";
import { playerView } from "@/lib/winter-games/views";
import { asRecord, handle, playerIdFrom, readBody } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const body = asRecord(await readBody(request));
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new GameError("Join the game first.", 401);
    const action = typeof body.action === "string" ? body.action : "";
    const now = Date.now();
    return mutateGame((state) => {
      const next = apply(state, action, playerId, body, now);
      return { state: next, value: playerView(next, now, playerId) };
    });
  });
}

function apply(
  state: Parameters<typeof submitJeopardy>[0],
  action: string,
  playerId: string,
  body: Record<string, unknown>,
  now: number,
) {
  switch (action) {
    case "jeopardy":
      return submitJeopardy(state, playerId, String(body.text ?? ""), now);
    case "survey":
      return submitSurvey(state, playerId, body.answers);
    case "guess":
      return submitGuess(state, playerId, String(body.text ?? ""), now);
    case "optOut":
      return setOptOut(state, playerId, Boolean(body.optOut));
    case "drawing":
      return submitDrawing(state, playerId, String(body.image ?? ""), now);
    case "vote":
      return submitVote(state, playerId, String(body.artistId ?? ""), now);
    case "leave":
      return leavePlayer(state, playerId);
    case "roll":
      return rollForPlayer(state, playerId, now);
    case "race":
      return submitRaceAnswer(state, playerId, String(body.text ?? ""), now);
    default:
      throw new GameError("Unknown action.", 400);
  }
}

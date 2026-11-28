import { BoardError, boardView, duck, pick, steer, throwSnowball, tick, armItem, voteElf } from "@/lib/winter-board/logic";
import { mutateBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom, readRecord } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/**
 * A player's move: { playerId, round, choice?: "up"|"hold"|"down", useItem?: boolean,
 * steer?: -1|1, lane?: 0|1|2, throwAt?: playerId, duck?: true, vote?: playerId }.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const body = await readRecord(request);
    const playerId = playerIdFrom(body.playerId);
    if (!playerId) throw new BoardError("Join the game first.");
    const acts = ["choice", "useItem", "steer", "lane", "throwAt", "duck", "vote"].filter((k) => body[k] !== undefined);
    if (acts.length === 0) throw new BoardError("Pick SPEED UP, HOLD or SLOW DOWN.");
    const now = Date.now();
    const state = await mutateBoard((current) => {
      let next = tick(current, now);
      if (body.duck !== undefined) return duck(next, playerId, { now });
      if (body.vote !== undefined) return voteElf(next, playerId, body.vote, { now });
      if (body.steer !== undefined || body.lane !== undefined) next = steer(next, playerId, { dir: body.steer, lane: body.lane }, body.round, { now });
      if (body.throwAt !== undefined) next = throwSnowball(next, playerId, body.throwAt, body.round, { now });
      if (body.useItem !== undefined) next = armItem(next, playerId, body.useItem, body.round, { now });
      if (body.choice !== undefined) next = pick(next, playerId, body.choice, body.round, { now });
      return next;
    });
    return boardView(state, playerId, now);
  });
}

import { boardView } from "@/lib/winter-board/logic";
import { readBoard } from "@/lib/winter-board/store";
import { handle, playerIdFrom } from "../route-kit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const playerId = playerIdFrom(new URL(request.url).searchParams.get("p"));
    return boardView(await readBoard(), playerId);
  });
}

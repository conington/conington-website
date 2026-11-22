"use client";

import { useState, useSyncExternalStore } from "react";

import { GIFTS_TO_FINISH, RULES } from "@/lib/winter-board/board";
import type { BoardView } from "@/lib/winter-board/logic";
import { BoardSvg } from "./board-svg";
import { postJson, useHydrated } from "./client";
import { LastEvent } from "./last-event";
import { TreePiece } from "./tree-piece";
import { useBoard } from "./use-board";

function readJoinLink(): string {
  return `${window.location.host}/winter-games/board`;
}

function useJoinLink(): string {
  return useSyncExternalStore(
    () => () => {},
    readJoinLink,
    () => "conington.org/winter-games/board",
  );
}

type HostBody =
  | { action: "roll" | "skip" | "restart" | "clear" }
  | { action: "choose"; route: "icy" | "cozy" }
  | { action: "remove"; playerId: string };

export function BoardHostApp() {
  const hydrated = useHydrated();
  const { view, error, setError, apply } = useBoard(null, hydrated);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const joinLink = useJoinLink();

  function act(body: HostBody) {
    if (busy) return;
    setBusy(true);
    setError(null);
    void postJson<BoardView>("/api/winter-board/host", body)
      .then((next) => {
        apply(next);
        setConfirm(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "That didn't work."))
      .finally(() => setBusy(false));
  }

  const current = view?.players.find((p) => p.id === view.turnId) ?? null;
  const forkPlayer = view?.pending ? view.players.find((p) => p.id === view.pending?.playerId) : null;
  const winner = view?.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;

  return (
    <main className="wb-host">
      <section className="wb-stage" aria-label="Board">
        {view ? <BoardSvg view={view} /> : <p className="wb-wait">Loading the board…</p>}
      </section>
      <aside className="wb-side">
        <h1 className="wb-title">Race to the North Pole</h1>
        <p className="wb-joinline">
          <span>Join at</span> <strong>{joinLink}</strong>
        </p>
        <ol className="wb-rules">
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
        {error ? (
          <p className="wb-error" role="alert">
            {error}
          </p>
        ) : null}
        {view ? (
          <>
            <div className="wb-now">
              {winner ? (
                <p className="wb-now-line">
                  <TreePiece treeId={winner.tree} size={44} /> {winner.name} wins!
                </p>
              ) : forkPlayer ? (
                <>
                  <p className="wb-now-line">
                    <TreePiece treeId={forkPlayer.tree} size={44} /> {forkPlayer.name} is at a fork
                  </p>
                  <div className="wb-row">
                    <button className="wb-btn wb-btn-icy" type="button" disabled={busy} onClick={() => act({ action: "choose", route: "icy" })}>
                      Pick icy for them
                    </button>
                    <button className="wb-btn wb-btn-cozy" type="button" disabled={busy} onClick={() => act({ action: "choose", route: "cozy" })}>
                      Pick cozy for them
                    </button>
                  </div>
                </>
              ) : current ? (
                <>
                  <p className="wb-now-line">
                    <TreePiece treeId={current.tree} size={44} /> {current.name}&apos;s turn
                  </p>
                  <div className="wb-row">
                    <button className="wb-btn" type="button" disabled={busy} onClick={() => act({ action: "roll" })}>
                      Roll for {current.name}
                    </button>
                    <button className="wb-btn wb-btn-quiet" type="button" disabled={busy} onClick={() => act({ action: "skip" })}>
                      Skip turn
                    </button>
                  </div>
                </>
              ) : (
                <p className="wb-now-line">Waiting for players to join…</p>
              )}
            </div>
            <LastEvent last={view.last} size="big" />
            <ul className="wb-roster" aria-label="Players">
              {view.players.map((player) => (
                <li key={player.id} className={player.id === view.turnId ? "is-current" : undefined}>
                  <TreePiece treeId={player.tree} size={30} />
                  <span className="wb-roster-name">{player.name}</span>
                  <span className="wb-roster-gifts" title="Gifts">
                    {Math.min(player.gifts, GIFTS_TO_FINISH)}/{GIFTS_TO_FINISH} gifts
                  </span>
                  {confirm === player.id ? (
                    <span className="wb-confirm">
                      Remove?
                      <button type="button" className="wb-mini wb-mini-warn" disabled={busy} onClick={() => act({ action: "remove", playerId: player.id })}>
                        Yes
                      </button>
                      <button type="button" className="wb-mini" onClick={() => setConfirm(null)}>
                        No
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="wb-mini" onClick={() => setConfirm(player.id)}>
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className="wb-row wb-endrow">
              {confirm === "restart" || confirm === "clear" ? (
                <span className="wb-confirm">
                  {confirm === "restart" ? "Everyone back to Start?" : "Remove everyone and clear the board?"}
                  <button type="button" className="wb-mini wb-mini-warn" disabled={busy} onClick={() => act({ action: confirm })}>
                    Yes
                  </button>
                  <button type="button" className="wb-mini" onClick={() => setConfirm(null)}>
                    No
                  </button>
                </span>
              ) : (
                <>
                  <button type="button" className="wb-mini" onClick={() => setConfirm("restart")}>
                    Play again
                  </button>
                  <button type="button" className="wb-mini" onClick={() => setConfirm("clear")}>
                    Clear board
                  </button>
                </>
              )}
            </div>
          </>
        ) : null}
      </aside>
    </main>
  );
}

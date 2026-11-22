"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { BoardView } from "@/lib/winter-board/logic";
import { MAX_NAME_LENGTH } from "@/lib/winter-board/logic";
import { GIFTS_TO_FINISH } from "@/lib/winter-board/board";
import { TREES } from "@/lib/winter-board/trees";
import { readWinterName, readWinterTree, useWinterName, writeWinterName, writeWinterTree } from "@/lib/winter-games/player-name";
import { postJson, useHydrated, usePlayerId, writePlayerId } from "./client";
import { LastEvent } from "./last-event";
import { TreePiece } from "./tree-piece";
import { useBoard } from "./use-board";

/**
 * `autoJoin` is set by the one player link (/winter-games/play): a browser that
 * already saved a name joins straight away with that name and its saved tree.
 */
export function BoardPlayerApp({ autoJoin = false }: { autoJoin?: boolean } = {}) {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const { view, error, setError, apply } = useBoard(playerId, hydrated);
  const me = view?.players.find((p) => p.id === playerId) ?? null;
  const joined = useCallback(
    (id: string, next: BoardView) => {
      writePlayerId(id);
      const piece = next.players.find((p) => p.id === id)?.tree;
      if (piece) writeWinterTree(piece);
      apply(next);
    },
    [apply],
  );
  const joining = useAutoJoin(autoJoin && hydrated, view, me != null, joined, setError);

  useEffect(() => {
    if (me?.tree) writeWinterTree(me.tree);
  }, [me?.tree]);

  return (
    <main className="wb-player">
      {!hydrated || (!view && !error) || joining ? <p className="wb-wait">{joining ? "Joining the board…" : "Loading the board…"}</p> : null}
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      {view && !me && !joining ? <JoinForm view={view} onJoined={joined} onError={setError} /> : null}
      {view && me && playerId ? <TurnPanel view={view} playerId={playerId} onView={apply} onError={setError} /> : null}
    </main>
  );
}

/** Joins once with the saved name and tree. If that fails (say the name is taken), the normal form shows with the reason. */
function useAutoJoin(
  enabled: boolean,
  view: BoardView | null,
  inGame: boolean,
  onJoined: (id: string, view: BoardView) => void,
  onError: (message: string | null) => void,
): boolean {
  const savedName = useWinterName();
  const tried = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (inGame) {
      tried.current = false;
      return;
    }
    if (!enabled || !view || tried.current || !savedName) return;
    tried.current = true;
    void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", { name: savedName, tree: readWinterTree() })
      .then((result) => {
        setFailed(false);
        onJoined(result.playerId, result.view);
      })
      .catch((err: unknown) => {
        setFailed(true);
        onError(err instanceof Error ? err.message : "Could not join.");
      });
  }, [enabled, view, inGame, savedName, onJoined, onError]);
  return enabled && view != null && !inGame && Boolean(savedName) && !failed;
}

function JoinForm({
  view,
  onJoined,
  onError,
}: {
  view: BoardView;
  onJoined: (id: string, view: BoardView) => void;
  onError: (message: string | null) => void;
}) {
  const [name, setName] = useState(() => readWinterName());
  const [picked, setPicked] = useState<string | null>(() => readWinterTree());
  const [pending, setPending] = useState(false);
  const taken = useMemo(() => new Set(view.takenTrees), [view.takenTrees]);
  // Keep a free tree picked at all times, so one click on Join always works.
  const firstFree = TREES.find((tree) => !taken.has(tree.id))?.id ?? null;
  const choice = picked && !taken.has(picked) ? picked : firstFree;

  return (
    <form
      className="wb-join"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const clean = name.trim();
        if (!clean) {
          onError("Type your name first.");
          return;
        }
        setPending(true);
        onError(null);
        writeWinterName(clean);
        void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", { name: clean, tree: choice })
          .then((result) => onJoined(result.playerId, result.view))
          .catch((err: unknown) => onError(err instanceof Error ? err.message : "Could not join."))
          .finally(() => setPending(false));
      }}
    >
      <h1 className="wb-join-title">Race to the North Pole</h1>
      <label className="wb-label" htmlFor="wb-name">
        Your name
      </label>
      <input
        id="wb-name"
        className="wb-input"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        onChange={(event) => setName(event.target.value)}
        placeholder="Type your name"
      />
      <fieldset className="wb-pick">
        <legend className="wb-label">Pick your tree</legend>
        <div className="wb-pick-grid">
          {TREES.map((tree) => {
            const isTaken = taken.has(tree.id);
            const on = choice === tree.id;
            return (
              <button
                key={tree.id}
                type="button"
                className={`wb-pick-btn${on ? " is-on" : ""}`}
                aria-pressed={on}
                disabled={isTaken}
                aria-label={isTaken ? `${tree.label}, taken` : tree.label}
                title={isTaken ? `${tree.label} (taken)` : tree.label}
                onClick={() => setPicked(tree.id)}
              >
                <TreePiece treeId={tree.id} size={52} dim={isTaken} />
                <span className="wb-pick-name">{isTaken ? "Taken" : tree.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
        {!firstFree ? <p className="wb-note">Every tree is taken, so you get a bonus color.</p> : null}
      </fieldset>
      <button className="wb-btn wb-btn-join" type="submit" disabled={pending}>
        {pending ? "Joining…" : "Join the game"}
      </button>
    </form>
  );
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
}

function TurnPanel({
  view,
  playerId,
  onView,
  onError,
}: {
  view: BoardView;
  playerId: string;
  onView: (view: BoardView) => void;
  onError: (message: string | null) => void;
}) {
  const me = view.players.find((p) => p.id === playerId);
  const [pending, setPending] = useState(false);
  const myTurn = view.phase === "playing" && view.turnId === playerId && !view.pending;
  const myFork = view.pending?.playerId === playerId;
  const doRoll = useCallback(() => {
    if (!myTurn || pending) return;
    setPending(true);
    onError(null);
    void postJson<BoardView>("/api/winter-board/roll", { playerId })
      .then(onView)
      .catch((err: unknown) => onError(err instanceof Error ? err.message : "That roll didn't go through."))
      .finally(() => setPending(false));
  }, [myTurn, pending, playerId, onView, onError]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      if (isTyping(event.target)) return;
      if (event.target instanceof HTMLButtonElement) return; // The button handles its own keys.
      event.preventDefault();
      doRoll();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doRoll]);

  function choose(route: "icy" | "cozy") {
    if (pending) return;
    setPending(true);
    onError(null);
    void postJson<BoardView>("/api/winter-board/choose", { playerId, route })
      .then(onView)
      .catch((err: unknown) => onError(err instanceof Error ? err.message : "That pick didn't go through."))
      .finally(() => setPending(false));
  }

  if (!me) return null;
  const winner = view.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;
  const waitingFor = view.pending
    ? view.players.find((p) => p.id === view.pending?.playerId)?.name
    : view.turnName;

  return (
    <section className="wb-turn">
      <header className="wb-me">
        <TreePiece treeId={me.tree} size={92} title={`Your piece: ${me.treeLabel} tree`} />
        <div>
          <p className="wb-me-name">{me.name}</p>
          <p className="wb-me-gifts">
            Gifts: {Math.min(me.gifts, GIFTS_TO_FINISH)} of {GIFTS_TO_FINISH}
          </p>
        </div>
      </header>

      {winner ? (
        <p className="wb-banner" role="status">
          {winner.id === playerId ? "You win!" : `${winner.name} wins!`}
        </p>
      ) : myFork ? (
        <div className="wb-fork" role="group" aria-label="Pick a path">
          <p className="wb-fork-title">Pick a path</p>
          <button className="wb-btn wb-btn-icy" type="button" disabled={pending} onClick={() => choose("icy")} autoFocus>
            Icy shortcut
            <span>Short, but slippery</span>
          </button>
          <button className="wb-btn wb-btn-cozy" type="button" disabled={pending} onClick={() => choose("cozy")}>
            Cozy path
            <span>Long, with more gifts</span>
          </button>
        </div>
      ) : (
        <button
          className={`wb-roll${myTurn ? " is-live" : ""}`}
          type="button"
          disabled={!myTurn || pending}
          onClick={doRoll}
          aria-describedby="wb-roll-help"
        >
          {myTurn ? (pending ? "Rolling…" : "Your turn!") : `Waiting for ${waitingFor ?? "players"}`}
        </button>
      )}
      <p id="wb-roll-help" className="wb-help">
        {myTurn ? "Click the button, or press Space or Enter, to roll." : myFork ? "" : "Watch the shared screen."}
      </p>

      <LastEvent last={view.last} size="small" />
    </section>
  );
}

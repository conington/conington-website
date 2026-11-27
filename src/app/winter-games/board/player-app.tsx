"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { BoardView, Choice } from "@/lib/winter-board/logic";
import { ITEM_LABEL, ITEM_LINE, MAX_NAME_LENGTH } from "@/lib/winter-board/logic";
import { TREES } from "@/lib/winter-board/trees";
import { readWinterName, readWinterTree, useWinterName, writeWinterName, writeWinterTree } from "@/lib/winter-games/player-name";
import { postJson, useHydrated, usePlayerId, writePlayerId } from "./client";
import { elfPhase } from "./elf";
import { Reveal } from "./reveal";
import { SleighArt, TrackSvg } from "./track";
import { useBoard } from "./use-board";
import { useServerNow } from "./use-now";

/**
 * `autoJoin` is set by the one player link (/winter-games/play): a browser that
 * already saved a name joins straight away with that name and its saved color.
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
    <main className={`wb-player${view && me && playerId ? " is-game" : ""}`}>
      {!hydrated || (!view && !error) || joining ? <p className="wb-wait">{joining ? "Joining the race…" : "Loading the race…"}</p> : null}
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      {view && !me && !joining ? <JoinForm view={view} onJoined={joined} onError={setError} /> : null}
      {view && me && playerId ? <Cockpit view={view} playerId={playerId} onView={apply} onError={setError} /> : null}
    </main>
  );
}

const CHOICES: { choice: Choice; label: string }[] = [
  { choice: "up", label: "SPEED UP" },
  { choice: "hold", label: "HOLD" },
  { choice: "down", label: "SLOW DOWN" },
];

/** The player's whole screen: their stretch of road, three big buttons, their speed and their item. Nothing else. */
function Cockpit({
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
  const now = useServerNow(view);
  const elf = elfPhase(view, now);
  const me = view.players.find((p) => p.id === playerId)!;
  const you = view.you;
  const [pending, setPending] = useState(false);
  const live = view.phase === "pick" && !pending;

  const send = (body: { choice?: Choice; useItem?: boolean }) => {
    setPending(true);
    onError(null);
    void postJson<BoardView>("/api/winter-board/pick", { playerId, round: view.round, ...body })
      .then(onView)
      .catch((err: unknown) => onError(err instanceof Error ? err.message : "That didn't go through. Try again."))
      .finally(() => setPending(false));
  };

  const winner = view.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;
  return (
    <div className="wb-cockpit">
      <div className="wb-mini-track">
        <TrackSvg view={view} now={now} meId={playerId} focusWidth={620} spotlightId={elf?.spotlightId ?? null} className="wb-track-player" />
        <Reveal view={view} now={now} elf={elf} compact />
      </div>
      <p className="wb-speed" aria-live="polite">
        Speed <strong>{me.speed}</strong>
        <span className="wb-speed-dots" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={`${n <= me.speed ? "is-on" : ""}${n >= 4 ? " is-hot" : ""}`} />
          ))}
        </span>
      </p>
      {view.phase === "lobby" ? <p className="wb-wait-line">You&apos;re in! The race starts soon.</p> : null}
      {view.phase === "won" ? (
        <p className="wb-wait-line">{winner?.id === playerId ? "You win! Merry Christmas!" : `${winner?.name ?? "Someone"} wins! You came ${ordinal(you?.rank ?? 0)}.`}</p>
      ) : null}
      {view.phase !== "lobby" && view.phase !== "won" ? (
        <>
          <div className="wb-choices" role="group" aria-label="Your speed this round">
            {CHOICES.map(({ choice, label }) => {
              const on = you?.pick === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  className={`wb-choice-btn is-${choice}${on ? " is-on" : ""}`}
                  aria-pressed={on}
                  disabled={!live}
                  onClick={() => send({ choice })}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {you?.item ? (
            <button
              type="button"
              className={`wb-item-btn${you.using ? " is-on" : ""}`}
              aria-pressed={you.using}
              disabled={!live}
              onClick={() => send({ useItem: !you.using })}
            >
              <span className="wb-item-name">{ITEM_LABEL[you.item]}</span>
              <span className="wb-item-line">{you.using ? "Ready! It goes when the round does." : ITEM_LINE[you.item]}</span>
            </button>
          ) : (
            <p className="wb-item-empty">Drive through a present to grab an item.</p>
          )}
        </>
      ) : null}
    </div>
  );
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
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
      <h1 className="wb-join-title">Sleigh Kart</h1>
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
        <legend className="wb-label">Pick your sleigh</legend>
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
                <svg className={`wb-pick-sleigh${isTaken ? " is-dim" : ""}`} viewBox="-30 -20 60 36" width="56" height="34" aria-hidden="true">
                  <SleighArt treeId={tree.id} />
                </svg>
                <span className="wb-pick-name">{isTaken ? "Taken" : tree.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
        {!firstFree ? <p className="wb-note">Every color is taken, so you get a bonus color.</p> : null}
      </fieldset>
      <button className="wb-btn wb-btn-join" type="submit" disabled={pending}>
        {pending ? "Joining…" : "Join the race"}
      </button>
    </form>
  );
}

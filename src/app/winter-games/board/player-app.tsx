"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";

import type { BoardView } from "@/lib/winter-board/logic";
import { MAX_NAME_LENGTH } from "@/lib/winter-board/logic";
import { TREES } from "@/lib/winter-board/trees";
import { readWinterName, readWinterTree, writeWinterName, writeWinterTree } from "@/lib/winter-games/player-name";
import { postJson, readJoinedEpoch, readPlayerId, RequestError, useHydrated, usePlayerId, writeJoinedEpoch, writePlayerId } from "./client";
import { joinErrorMessage } from "./join-error";
import { useLowFx } from "./low-fx";
import { NewsFeed, TrackKey } from "./hud";
import { SleighArt, TrackSvg } from "./track";
import { useBoard } from "./use-board";
import { useServerNow } from "./use-now";

/**
 * `autoJoin` is set by the one player link (/winter-games/play): a browser that
 * already saved a name joins straight away with that name and its saved color,
 * once, when the page first loads.
 */
export function BoardPlayerApp({ autoJoin = false }: { autoJoin?: boolean } = {}) {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const { view, error, setError, apply, refresh } = useBoard(playerId, hydrated);
  const [joinError, setJoinError] = useState<string | null>(null);
  const lowFx = useLowFx();
  const me = view?.players.find((p) => p.id === playerId) ?? null;
  const joined = useCallback(
    (id: string, next: BoardView) => {
      writePlayerId(id);
      writeJoinedEpoch(next.epoch ?? 0);
      const piece = next.players.find((p) => p.id === id)?.tree;
      if (piece) writeWinterTree(piece);
      setJoinError(null);
      apply(next, true);
    },
    [apply],
  );
  const joining = useAutoJoin(autoJoin && hydrated, view, me != null, joined, setJoinError);

  // A failed click stays up only briefly: the next successful poll already clears it,
  // and this catches the case where the board hasn't changed yet.
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 4000);
    return () => window.clearTimeout(timer);
  }, [error, setError]);

  useEffect(() => {
    if (me?.tree) writeWinterTree(me.tree);
  }, [me?.tree]);

  return (
    <main className={`wb-player${view && me && playerId ? " is-game" : ""}${lowFx ? " wb-lowfx" : ""}`} data-lowfx={lowFx ? "1" : "0"}>
      {!hydrated || (!view && !error) || joining ? <p className="wb-wait">{joining ? "Joining the race…" : "Loading the race…"}</p> : null}
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      {view && !me && !joining ? <JoinForm view={view} onJoined={joined} error={joinError} onError={setJoinError} /> : null}
      {view && me && playerId ? <Cockpit view={view} playerId={playerId} onView={(next) => apply(next, true)} onError={setError} refresh={refresh} /> : null}
    </main>
  );
}


type RollBody = { round?: number; roll?: true; throw?: true };

function pressDown(e: PointerEvent<HTMLButtonElement>, act: () => void) {
  const button = e.currentTarget;
  if (e.pointerType !== "touch" && e.button === 0) {
    button.dataset.down = "1";
    act();
  } else delete button.dataset.down;
}
function pressClick(e: MouseEvent<HTMLButtonElement>, act: () => void) {
  const button = e.currentTarget;
  if (e.detail > 0 && button.dataset.down) {
    delete button.dataset.down;
    return;
  }
  act();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function useDeliver(playerId: string, onView: (view: BoardView) => void, refresh: () => Promise<BoardView>) {
  return useCallback(
    async (body: RollBody): Promise<"ok" | "later"> => {
      let payload = body;
      for (let attempt = 0; attempt < 7; attempt += 1) {
        try {
          onView(await postJson<BoardView>("/api/winter-board/pick", { playerId, ...payload }));
          return "ok";
        } catch (err) {
          const status = err instanceof RequestError ? err.status : 0;
          const code = err instanceof RequestError ? err.code : null;
          if (status === 409 && code === "round" && payload.round !== undefined) {
            const fresh = await refresh().catch(() => null);
            if (fresh && fresh.phase === "roll" && fresh.round !== payload.round && fresh.you?.canRoll) {
              payload = { ...payload, round: fresh.round };
              continue;
            }
            return "later";
          }
          if (status === 0 || status >= 500) {
            await sleep(Math.min(1600, 120 * 2 ** attempt));
            continue;
          }
          throw err;
        }
      }
      throw new Error("The board is busy. Click again in a second.");
    },
    [playerId, onView, refresh],
  );
}

function Die({ value, spinning }: { value: number | null; spinning: boolean }) {
  const blank = spinning || value == null;
  return (
    <div className="wb-die-block">
      <div className={`wb-die${spinning ? " is-spin" : ""}`} aria-hidden="true">
        <span className="wb-die-face">{blank ? "" : value}</span>
      </div>
      <span className="wb-die-label">Your die</span>
    </div>
  );
}

function Cockpit({
  view,
  playerId,
  onView,
  onError,
  refresh,
}: {
  view: BoardView;
  playerId: string;
  onView: (view: BoardView) => void;
  onError: (message: string | null) => void;
  refresh: () => Promise<BoardView>;
}) {
  const now = useServerNow(view);
  const me = view.players.find((p) => p.id === playerId)!;
  const you = view.you;
  const deliver = useDeliver(playerId, onView, refresh);
  const [spinning, setSpinning] = useState(false);
  const [busy, setBusy] = useState(false);
  const shownRoll = you?.roll ?? me.roll;
  const canRoll = !!you?.canRoll && !busy && !spinning;
  const canThrow = !!you?.canThrow && !busy && !spinning;

  const onRoll = () => {
    if (!canRoll) return;
    setBusy(true);
    setSpinning(true);
    onError(null);
    void deliver({ roll: true, round: view.round })
      .catch((err: unknown) => onError(err instanceof Error ? err.message : "That didn't work. Click Roll again."))
      .finally(() => {
        window.setTimeout(() => {
          setSpinning(false);
          setBusy(false);
        }, 600);
      });
  };

  const onThrow = () => {
    if (!canThrow) return;
    setBusy(true);
    onError(null);
    void deliver({ throw: true })
      .catch((err: unknown) => onError(err instanceof Error ? err.message : "That didn't work. Click Throw snowball again."))
      .finally(() => setBusy(false));
  };

  return (
    <div className="wb-cockpit">
      <div className="wb-phone-track" aria-hidden="true">
        <TrackSvg view={view} now={now} className="wb-track-player" />
      </div>
      <TrackKey />
      <div className="wb-hud">
      <NewsFeed items={view.feed ?? []} now={now} youId={you ? me.id : null} />
      <div className="wb-place-block">
        <p className="wb-place">{you?.placeLine ?? ""}</p>
        {you?.spacesLine ? <p className="wb-spaces">{you.spacesLine}</p> : null}
      </div>
      {you?.personal ? (
        <div className="wb-personal" role="status" aria-live="polite">
          <p className="wb-personal-title">{you.personal.title}</p>
          <p className="wb-personal-line">{you.personal.line}</p>
          {you.story.length ? <p className="wb-story">{you.story.join(" · ")}</p> : null}
        </div>
      ) : you?.story.length ? (
        <p className="wb-story">{you.story.join(" · ")}</p>
      ) : null}
      {canRoll || spinning ? (
        <div className="wb-roll-wrap">
          <Die value={spinning ? null : shownRoll} spinning={spinning} />
          <button
            type="button"
            className="wb-btn wb-roll-btn"
            disabled={!canRoll}
            onPointerDown={(e) => pressDown(e, onRoll)}
            onClick={(e) => pressClick(e, onRoll)}
          >
            Roll
          </button>
          {canThrow ? (
            <button
              type="button"
              className="wb-btn wb-throw-btn"
              onPointerDown={(e) => pressDown(e, onThrow)}
              onClick={(e) => pressClick(e, onThrow)}
            >
              Throw snowball
            </button>
          ) : null}
        </div>
      ) : (
        <div className="wb-wait-turn">
          <p className="wb-wait-line">{you?.waitLine ?? (view.phase === "lobby" ? "Waiting for the host to start the race." : "Not your turn yet.")}</p>
          {canThrow ? (
            <button
              type="button"
              className="wb-btn wb-throw-btn"
              onPointerDown={(e) => pressDown(e, onThrow)}
              onClick={(e) => pressClick(e, onThrow)}
            >
              Throw snowball
            </button>
          ) : null}
        </div>
      )}
      </div>
    </div>
  );
}

/**
 * Joins once, when the page first loads, with the saved name and tree. Never again after that:
 * a player dropped by Reset room (or removed by the host) sees the join form instead of popping
 * straight back in. A browser whose saved player was in this same room and is gone was dropped,
 * so it doesn't rejoin on load either. If joining fails (say the name is taken), the form shows why.
 */
function useAutoJoin(
  enabled: boolean,
  view: BoardView | null,
  inGame: boolean,
  onJoined: (id: string, view: BoardView) => void,
  onError: (message: string | null) => void,
): boolean {
  const decided = useRef(false);
  const [state, setState] = useState<"deciding" | "joining" | "off">("deciding");
  const ready = enabled && view != null;
  const epoch = view?.epoch ?? 0;
  useEffect(() => {
    if (!ready || decided.current) return;
    const timer = window.setTimeout(() => {
      decided.current = true;
      const savedName = readWinterName();
      const droppedHere = readPlayerId() != null && readJoinedEpoch() === epoch;
      if (inGame || !savedName || droppedHere) {
        setState("off");
        return;
      }
      setState("joining");
      void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", {
        name: savedName,
        tree: readWinterTree(),
        playerId: readPlayerId() ?? undefined,
      })
        .then((result) => onJoined(result.playerId, result.view))
        .catch((err: unknown) => onError(joinErrorMessage(err)))
        .finally(() => setState("off"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ready, epoch, inGame, onJoined, onError]);
  if (!enabled) return false;
  return state === "joining" || (state === "deciding" && view != null && !inGame && Boolean(readWinterName()));
}

function JoinForm({
  view,
  onJoined,
  error,
  onError,
}: {
  view: BoardView;
  onJoined: (id: string, view: BoardView) => void;
  error: string | null;
  onError: (message: string | null) => void;
}) {
  const [name, setName] = useState(() => readWinterName());
  const [picked, setPicked] = useState<string | null>(() => readWinterTree());
  const [pending, setPending] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const taken = useMemo(() => new Set(view.takenTrees), [view.takenTrees]);
  // Keep a free tree picked at all times, so one click on Join always works.
  const firstFree = TREES.find((tree) => !taken.has(tree.id))?.id ?? null;
  const choice = picked && !taken.has(picked) ? picked : firstFree;

  useEffect(() => {
    if (error) nameRef.current?.focus();
  }, [error]);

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
        if (choice) writeWinterTree(choice);
        void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", { name: clean, tree: choice, playerId: readPlayerId() ?? undefined })
          .then((result) => onJoined(result.playerId, result.view))
          .catch((err: unknown) => onError(joinErrorMessage(err)))
          .finally(() => setPending(false));
      }}
    >
      <h1 className="wb-join-title">Sleigh Kart</h1>
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      <label className="wb-label" htmlFor="wb-name">
        Your name
      </label>
      <input
        id="wb-name"
        ref={nameRef}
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

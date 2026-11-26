"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { BoardView } from "@/lib/winter-board/logic";
import { MAX_NAME_LENGTH } from "@/lib/winter-board/logic";
import { GIFTS_TO_FINISH } from "@/lib/winter-board/board";
import { TREES } from "@/lib/winter-board/trees";
import { readWinterName, readWinterTree, useWinterName, writeWinterName, writeWinterTree } from "@/lib/winter-games/player-name";
import { postJson, useHydrated, usePlayerId, writePlayerId } from "./client";
import { BoardSvg } from "./board-svg";
import { ElfOverlay, useElfPhase } from "./elf";
import { LastEvent } from "./last-event";
import { RiskMeter, TurnTimer, WinStats } from "./meters";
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
      {view && me && playerId ? <PlayerBoard view={view} /> : null}
      {view && me && playerId ? <TurnPanel view={view} playerId={playerId} onView={apply} onError={setError} /> : null}
    </main>
  );
}

/** The same live board as the big screen, read-only, so players can see where everyone is. */
function PlayerBoard({ view }: { view: BoardView }) {
  const elf = useElfPhase(view);
  return (
    <section className="wb-pboard" aria-label="The board">
      <BoardSvg view={view} bigTags elf={elf} />
    </section>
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

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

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
  const elf = useElfPhase(view);
  const free = view.phase === "playing" && !view.pending && !view.grinch && !view.elf;
  const myTurn = free && view.turnId === playerId;
  const myFork = view.pending?.playerId === playerId;
  const myGrinch = view.grinch?.playerId === playerId;
  const quiz = view.quiz && view.now < view.quiz.endsAt ? view.quiz : null;
  const quizOpen = quiz != null && quiz.mine == null;
  const pushing = myTurn && view.turnTotal > 0;
  // At most the Roll button plus 3 choices: with a guess open, Roll again and Stop wait until you pick.
  const turnHidden = quizOpen && pushing;

  const step = view.step;
  function send(url: string, body: Record<string, unknown>, fallback: string) {
    if (pending) return;
    setPending(true);
    onError(null);
    void postJson<BoardView>(url, { playerId, step, ...body })
      .then(onView)
      .catch((err: unknown) => onError(errorText(err, fallback)))
      .finally(() => setPending(false));
  }

  function doRoll() {
    if (!myTurn || turnHidden) return;
    send("/api/winter-board/roll", {}, "That roll didn't go through.");
  }
  const rollRef = useRef(doRoll);
  useEffect(() => {
    rollRef.current = doRoll;
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      if (isTyping(event.target)) return;
      if (event.target instanceof HTMLButtonElement) return; // The button handles its own keys.
      event.preventDefault();
      rollRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!me) return null;
  const winner = view.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;
  const waitingFor = view.pending
    ? view.players.find((p) => p.id === view.pending?.playerId)?.name
    : view.grinch
      ? view.players.find((p) => p.id === view.grinch?.playerId)?.name
      : view.turnName;
  const revealFresh = view.reveal && view.now - view.reveal.at < 8000 ? view.reveal : null;
  const iWon = revealFresh?.winners.find((w) => w.id === playerId);
  const bust = view.last?.kind === "bust" && view.last.playerId === playerId && view.now - view.last.at < 6000 ? view.last : null;

  let action: ReactNode;
  let help = "";
  if (winner) {
    action = (
      <div className="wb-winbox" role="status">
        <p className="wb-banner">{winner.id === playerId ? "You win!" : `${winner.name} wins!`}</p>
        <WinStats view={view} />
      </div>
    );
  } else if (myGrinch && view.grinch) {
    action = (
      <div className="wb-grinch-pick" role="group" aria-label="Pick who the Grinch robs">
        <p className="wb-choice-title">Grinch! Steal a gift from:</p>
        <div className="wb-targets">
          {view.grinch.targets.map((t) => (
            <button
              key={t.id}
              type="button"
              className="wb-target"
              disabled={pending}
              onClick={() => send("/api/winter-board/steal", { victimId: t.id }, "That steal didn't go through.")}
            >
              <TreePiece treeId={t.tree} size={34} />
              <span className="wb-target-name">{t.name}</span>
              <span className="wb-target-gifts">{t.gifts}</span>
            </button>
          ))}
        </div>
      </div>
    );
    help = `Click a name. In ${Math.max(0, Math.ceil((view.grinch.deadline - view.now) / 1000))}s the Grinch picks for you.`;
  } else if (myFork) {
    action = (
      <div className="wb-fork" role="group" aria-label="Pick a path">
        <p className="wb-fork-title">Pick a path</p>
        <button className="wb-btn wb-btn-icy" type="button" disabled={pending} onClick={() => send("/api/winter-board/choose", { route: "icy" }, "That pick didn't go through.")}>
          Icy shortcut
          <span>Short, but slippery</span>
        </button>
        <button className="wb-btn wb-btn-cozy" type="button" disabled={pending} onClick={() => send("/api/winter-board/choose", { route: "cozy" }, "That pick didn't go through.")}>
          Cozy path
          <span>Long, with more gifts</span>
        </button>
      </div>
    );
  } else if (turnHidden) {
    action = <RiskMeter total={view.turnTotal} rolls={view.turnRolls} label="Your total" />;
    help = "Pick a punchline first, then roll again or stop.";
  } else if (pushing) {
    action = (
      <>
        <RiskMeter total={view.turnTotal} rolls={view.turnRolls} label="Your total" />
        <div className="wb-push" role="group" aria-label="Roll again or stop">
          <button className="wb-roll is-live wb-roll-again" type="button" disabled={pending} onClick={doRoll}>
            Roll again
          </button>
          <button className="wb-btn wb-btn-stop" type="button" disabled={pending} onClick={() => send("/api/winter-board/stop", {}, "That stop didn't go through.")}>
            Stop
            <span>Move {view.turnTotal}</span>
          </button>
        </div>
      </>
    );
    help = "A 1 snows you in and you lose it all.";
  } else {
    const other = !myTurn && view.turnTotal > 0 && view.turnId !== playerId;
    action = (
      <>
        <button
          className={`wb-roll${myTurn ? " is-live" : ""}${quizOpen ? " is-short" : ""}`}
          type="button"
          disabled={!myTurn || pending}
          onClick={doRoll}
          aria-describedby="wb-roll-help"
        >
          {myTurn ? (pending ? "Rolling…" : "Your turn! Roll") : `Waiting for ${waitingFor ?? "players"}`}
        </button>
        {other ? <RiskMeter total={view.turnTotal} rolls={view.turnRolls} label={`${view.turnName ?? "They"} has`} small /> : null}
      </>
    );
    help = myTurn ? "Click Roll, or press Space or Enter. Roll as often as you like." : quizOpen ? "" : "Watch the shared screen.";
  }

  if (view.finalLeft && !winner) {
    const mine = view.finalLeft.includes(me.name);
    help = `${mine ? "Final round! You get one last turn." : "Final round! Your turns are done."}${help ? ` ${help}` : ""}`;
  }

  return (
    <section className="wb-turn">
      <header className="wb-me">
        <TreePiece treeId={me.tree} size={quizOpen ? 56 : 76} title={`Your piece: ${me.treeLabel} tree`} />
        <div>
          <p className="wb-me-name">{me.name}</p>
          <p className="wb-me-gifts">
            Gifts: {Math.min(me.gifts, GIFTS_TO_FINISH)} of {GIFTS_TO_FINISH}
          </p>
        </div>
      </header>

      <ElfOverlay phase={elf} compact />

      {quiz && !winner ? (
        <Punchline
          quiz={quiz}
          now={view.now}
          disabled={pending}
          onPick={(choice) => {
            if (pending) return;
            setPending(true);
            onError(null);
            void postJson<BoardView>("/api/winter-board/answer", { playerId, choice })
              .then(onView)
              .catch((err: unknown) => onError(errorText(err, "That pick didn't go through.")))
              .finally(() => setPending(false));
          }}
        />
      ) : revealFresh && !winner ? (
        <p className={`wb-revealnote${iWon ? " is-right" : ""}`} role="status">
          {iWon ? (iWon.moved ? "You got the punchline! Up 1 square." : "You got the punchline!") : `Punchline: ${revealFresh.a}`}
        </p>
      ) : null}

      {bust && !quizOpen && !winner ? (
        <p className="wb-bust" role="status">
          <strong>Snowed in!</strong>
          <span>{bust.total ? `You rolled a 1 and lost ${bust.total}.` : "You rolled a 1. No move this turn."}</span>
        </p>
      ) : null}
      {(myTurn || myFork) && !winner ? <TurnTimer view={view} mine /> : null}
      {action}
      {help ? (
        <p id="wb-roll-help" className="wb-help">
          {help}
        </p>
      ) : null}

      <LastEvent last={view.last} size="small" hideJoke={quiz != null} />
    </section>
  );
}

function Punchline({
  quiz,
  now,
  disabled,
  onPick,
}: {
  quiz: NonNullable<BoardView["quiz"]>;
  now: number;
  disabled: boolean;
  onPick: (choice: number) => void;
}) {
  const left = Math.max(0, Math.ceil((quiz.endsAt - now) / 1000));
  return (
    <div className="wb-quiz" role="group" aria-label="Pick the punchline">
      <p className="wb-quiz-q">
        <span className="wb-quiz-time" aria-label={`${left} seconds left`}>
          {left}s
        </span>
        {quiz.q}
      </p>
      {quiz.mine == null ? (
        <div className="wb-quiz-choices">
          {quiz.choices.map((line, i) => (
            <button key={line} type="button" className="wb-choice" disabled={disabled} onClick={() => onPick(i)}>
              {line}
            </button>
          ))}
        </div>
      ) : (
        <p className="wb-quiz-picked">You picked: {quiz.choices[quiz.mine]} Watch the big screen.</p>
      )}
    </div>
  );
}

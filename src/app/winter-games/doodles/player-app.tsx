"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { clearWinterName, readWinterName, useWinterName, writeWinterName } from "@/lib/winter-games/player-name";
import { MAX_NAME_LENGTH, POLL_MS } from "@/lib/winter-doodles/constants";
import type { PlayerView } from "@/lib/winter-doodles/view-types";
import { DoodleCanvas, clearSavedInk, type DoodleCanvasHandle } from "./canvas";
import {
  RequestError,
  clearStoredPlayer,
  getJson,
  postJson,
  readStoredPlayerId,
  readStoredPlayerName,
  useHydrated,
  usePlayerId,
  usePlayerName,
  writeStoredPlayer,
} from "./client";
import { DoodleMark } from "./decorations";
import { Gallery, Podium, Prompt, Timer, Winners, liveMessage, pagesBesidesWinners, useCountdown } from "./widgets";

/**
 * On the one player link (/winter-games/play) `autoJoin` joins with the name the
 * browser saved (in any phase; late joiners watch until the next round), and
 * `embedded` hides the link back to the games list.
 */
export function PlayerApp({ autoJoin = false, embedded = false }: { autoJoin?: boolean; embedded?: boolean } = {}) {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const storedName = usePlayerName();
  const { view, error, setError, apply, forget } = usePlayerPoll(playerId, hydrated);
  const remaining = useCountdown(view);
  const rejoiningOld = useAutoRejoin(view, hydrated && !autoJoin, playerId, storedName, apply, setError);
  const joining = useAutoJoin(autoJoin && hydrated, view, storedName, apply, setError);
  const rejoining = rejoiningOld || joining;
  const surface =
    view?.you && (view.phase === "voting" || view.phase === "results")
      ? "wall"
      : view?.you && view.phase === "podium"
        ? "board"
        : "book";
  const drawing = Boolean(view?.you && view.phase === "drawing");
  const wide = surface === "wall" || surface === "board";

  return (
    <main className={`wd-shell${drawing ? " wd-shell-draw" : ""}${wide ? " wd-shell-wide" : ""}`}>
      <article className="wd-sheet" data-surface={surface}>
        <header className="wd-top">
          {embedded ? null : (
            <Link className="wd-back" href="/winter-games">
              ← All Winter Games
            </Link>
          )}
          <p className="wd-brand">
            <DoodleMark />
            Holiday Doodles
          </p>
          {view?.you ? <p className="wd-score">{view.you.role === "spectator" ? "Watching" : view.you.name}</p> : null}
        </header>
        <p className="wd-sr" aria-live="polite">
          {liveMessage(view)}
        </p>
        {!hydrated || (!view && !error) ? <p className="wd-lede">Getting the paper ready…</p> : null}
        {error ? (
          <p className="wd-error" role="alert">
            {error}
          </p>
        ) : null}
        {view ? (
          <PlayerBody
            view={view}
            playerId={playerId}
            storedName={storedName}
            remaining={remaining}
            rejoining={rejoining}
            staleSeat={Boolean(playerId) && view.you == null}
            onError={setError}
            onView={apply}
            onLeave={() => {
              forget();
              clearStoredPlayer();
              // On the one player link a saved name would rejoin right away, so forget it too.
              if (autoJoin) clearWinterName();
            }}
          />
        ) : null}
      </article>
    </main>
  );
}

function usePlayerPoll(playerId: string | null, enabled: boolean) {
  const [view, setView] = useState<PlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((next: PlayerView) => {
    setView((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);

  const forget = useCallback(() => setView(null), []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    const pull = async () => {
      try {
        const query = playerId ? `?playerId=${encodeURIComponent(playerId)}` : "";
        const next = await getJson<PlayerView>(`/api/winter-doodles/state${query}`);
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Having trouble reaching the game. Retrying…");
        }
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void pull(), POLL_MS);
      }
    };
    void pull();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, playerId, apply]);

  return { view, error, setError, apply, forget };
}

/** Joins once with the saved name. If that fails (say the name is taken), the normal form shows with the reason. */
function useAutoJoin(
  enabled: boolean,
  view: PlayerView | null,
  storedName: string | null,
  apply: (view: PlayerView) => void,
  setError: (message: string | null) => void,
): boolean {
  const winterName = useWinterName();
  const savedName = winterName || storedName || "";
  const tried = useRef(false);
  const [failed, setFailed] = useState(false);
  const inGame = Boolean(view?.you);
  useEffect(() => {
    if (inGame) {
      tried.current = false;
      return;
    }
    if (!enabled || !view || tried.current || !savedName) return;
    tried.current = true;
    void postJson<{ playerId: string; view: PlayerView }>("/api/winter-doodles/join", { name: savedName })
      .then((result) => {
        setFailed(false);
        writeStoredPlayer(result.playerId, result.view.you?.name ?? savedName);
        apply(result.view);
      })
      .catch((err: unknown) => {
        setFailed(true);
        setError(err instanceof Error ? err.message : "Could not join.");
      });
  }, [enabled, view, inGame, savedName, apply, setError]);
  return enabled && view != null && !inGame && Boolean(savedName) && !failed;
}

function useAutoRejoin(
  view: PlayerView | null,
  hydrated: boolean,
  playerId: string | null,
  storedName: string | null,
  apply: (view: PlayerView) => void,
  setError: (message: string | null) => void,
) {
  const triedFrom = useRef<string | null>(null);
  const [failedFrom, setFailedFrom] = useState<string | null>(null);

  useEffect(() => {
    if (view?.you) {
      triedFrom.current = null;
      return;
    }
    if (!hydrated || !view || view.phase !== "lobby") return;
    const name = storedName ?? readStoredPlayerName();
    const previousId = playerId ?? readStoredPlayerId();
    if (!name || !previousId || triedFrom.current === previousId) return;
    triedFrom.current = previousId;
    void postJson<{ playerId: string; view: PlayerView }>("/api/winter-doodles/join", { name })
      .then((result) => {
        triedFrom.current = result.playerId;
        writeStoredPlayer(result.playerId, name);
        apply(result.view);
      })
      .catch((err: unknown) => {
        setFailedFrom(previousId);
        setError(err instanceof Error ? err.message : "Could not take your seat back.");
      });
  }, [hydrated, view, playerId, storedName, apply, setError]);

  if (!view || view.you || view.phase !== "lobby" || !playerId || !storedName) return false;
  return failedFrom !== playerId;
}

function PlayerBody({
  view,
  playerId,
  storedName,
  remaining,
  rejoining,
  staleSeat,
  onError,
  onView,
  onLeave,
}: {
  view: PlayerView;
  playerId: string | null;
  storedName: string | null;
  remaining: number | null;
  rejoining: boolean;
  staleSeat: boolean;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
  onLeave: () => void;
}) {
  if (!view.you) {
    if (rejoining) {
      return (
        <>
          <Prompt prompt={view.prompt} kicker="Still here" />
          <p className="wd-lede">Holding your place on the next page…</p>
        </>
      );
    }
    return (
      <JoinForm
        prompt={view.prompt}
        started={view.phase !== "lobby"}
        staleSeat={staleSeat}
        initialName={readWinterName() || storedName || ""}
        onError={onError}
        onJoined={(id, name, next) => {
          writeWinterName(name);
          writeStoredPlayer(id, name);
          onView(next);
        }}
      />
    );
  }

  if (view.phase === "lobby") {
    return <Lobby view={view} onLeave={async () => leaveSeat(playerId, onError, onLeave)} />;
  }

  const watching = view.you.role === "spectator";

  return (
    <>
      {watching ? <WatchNote /> : null}
      {view.phase === "drawing" ? (
        <DrawingRound view={view} playerId={playerId} remaining={remaining} watching={watching} onError={onError} onView={onView} />
      ) : null}
      {view.phase === "voting" ? (
        <VotingRound view={view} playerId={playerId} watching={watching} onError={onError} onView={onView} />
      ) : null}
      {view.phase === "results" && view.winners ? (
        <>
          <Prompt prompt={view.prompt} kicker="Top doodle" />
          <Winners winners={view.winners} />
          <RemainingPages gallery={view.gallery} winners={view.winners} />
        </>
      ) : null}
      {view.phase === "podium" && view.podium ? (
        <>
          <Prompt prompt={view.prompt} kicker="Scores" />
          {view.winners ? <Winners winners={view.winners} /> : null}
          {view.winners && view.winners.length === 0 ? null : (
            <Podium places={view.podium.places} everyone={view.podium.everyone} />
          )}
        </>
      ) : null}
    </>
  );
}

async function leaveSeat(
  playerId: string | null,
  onError: (message: string | null) => void,
  onLeave: () => void,
) {
  if (!playerId) {
    onLeave();
    return;
  }
  try {
    await postJson("/api/winter-doodles/leave", { playerId });
    onLeave();
  } catch (err) {
    onError(err instanceof Error ? err.message : "Could not leave.");
  }
}

function RemainingPages({
  gallery,
  winners,
}: {
  gallery: PlayerView["gallery"];
  winners: { drawingId: string }[];
}) {
  const pages = pagesBesidesWinners(gallery, winners);
  if (pages.length === 0) return null;
  return <Gallery cards={pages} canVote={false} pendingId={null} />;
}

function WatchNote() {
  return (
      <p className="wd-banner">
        <strong>Next page</strong>
        You are watching this round. In the next round you draw too, no need to join again.
      </p>
  );
}

function JoinForm({
  prompt,
  started,
  staleSeat,
  initialName,
  onError,
  onJoined,
}: {
  prompt: string;
  started: boolean;
  staleSeat: boolean;
  initialName: string;
  onError: (message: string | null) => void;
  onJoined: (playerId: string, name: string, view: PlayerView) => void;
}) {
  const [name, setName] = useState(initialName);
  const [pending, setPending] = useState(false);

  return (
    <>
      <Prompt prompt={prompt} kicker="Today" />
      <p className="wd-lede">
        {started
          ? "This round already started. Join to watch. You draw next round."
          : staleSeat
            ? "That name is not in this game anymore. Join again."
            : "Type your name to join. The host starts the clock when everyone is in. No account needed."}
      </p>
      <form
        className="wd-form"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!trimmed) return;
          setPending(true);
          onError(null);
          void postJson<{ playerId: string; view: PlayerView }>("/api/winter-doodles/join", { name: trimmed })
            .then((result) => onJoined(result.playerId, result.view.you?.name ?? trimmed, result.view))
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "Could not join.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="wd-label" htmlFor="player-name">
          Your name
          <input
            id="player-name"
            className="wd-input"
            value={name}
            placeholder="Write your name here"
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoCapitalize="words"
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button className="wd-btn" type="submit" disabled={pending}>
          {pending ? "Joining…" : started ? "Watch this round" : "Join"}
        </button>
      </form>
    </>
  );
}

function Lobby({ view, onLeave }: { view: PlayerView; onLeave: () => void }) {
  const players = view.roster.filter((person) => !person.spectator);
  return (
    <>
      <Prompt prompt={view.prompt} kicker="Waiting room" />
      <h2 className="wd-title wd-title-sm">You&apos;re on the page, {view.you?.name}</h2>
      <p className="wd-lede">
        {view.playerCount === 1 ? "Just you and the paper." : `${view.playerCount} names on the page.`} The host starts
        the clock.
      </p>
      {players.some((person) => person.name !== view.you?.name) ? (
        <ul className="wd-roster">
          {players
            .filter((person) => person.name !== view.you?.name)
            .map((person) => (
              <li key={person.name}>{person.name}</li>
            ))}
        </ul>
      ) : null}
      <button className="wd-btn wd-btn-ghost" type="button" onClick={onLeave}>
        That&apos;s not my name
      </button>
    </>
  );
}

function DrawingRound({
  view,
  playerId,
  remaining,
  watching,
  onError,
  onView,
}: {
  view: PlayerView;
  playerId: string | null;
  remaining: number | null;
  watching: boolean;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
}) {
  const canvasRef = useRef<DoodleCanvasHandle>(null);
  const [ink, setInk] = useState(false);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const sent = view.you?.submitted ?? false;
  const timeUp = remaining != null && remaining <= 0;
  const sendingRef = useRef(false);
  const attempted = useRef(false);
  const onInkChange = useCallback((hasInk: boolean) => setInk(hasInk), []);

  const submit = useCallback(
    async (reason: "done" | "timer") => {
      if (!playerId || sendingRef.current || sent || watching) return;
      sendingRef.current = true;
      attempted.current = true;
      setSending(true);
      onError(null);
      try {
        const image = await canvasRef.current?.toImage();
        if (!image) {
          if (reason === "timer") setNote("Time's up. A blank sheet stays out.");
          else onError("Draw something first.");
          return;
        }
        const result = await postJson<{ view: PlayerView }>("/api/winter-doodles/drawing", { playerId, image });
        clearSavedInk();
        onView(result.view);
        setNote(reason === "timer" ? "Time's up. Your page is in." : "Page turned in.");
      } catch (err) {
        if (err instanceof RequestError && err.status === 409) {
          setNote("Your page is already in.");
          return;
        }
        attempted.current = false;
        onError(err instanceof Error ? err.message : "Could not send the doodle.");
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [onError, onView, playerId, sent, watching],
  );

  useEffect(() => {
    if (sent || watching || remaining == null || remaining > 0) return;
    const timer = window.setTimeout(() => {
      if (attempted.current) return;
      void submit("timer");
    }, 50);
    return () => window.clearTimeout(timer);
  }, [remaining, sent, watching, submit]);

  return (
    <>
      <div className="wd-row">
        <Prompt prompt={view.prompt} kicker="Draw this" />
        {remaining != null ? <Timer remainingMs={remaining} totalMs={view.durationMs} /> : null}
      </div>
      <p className="wd-count">
        {view.drawingCount === 0
          ? "Not turned in yet"
          : `${view.drawingCount} of ${view.playerCount} drawings turned in`}
      </p>
      {watching ? (
        <p className="wd-lede">The clock is running. Your sheet is the next one.</p>
      ) : (
        <>
          {sent ? (
            <p className="wd-banner">
              <strong>Sent</strong>
              It&apos;s in. Voting starts when the host is ready.
            </p>
          ) : null}
          {note ? <p className="wd-muted">{note}</p> : null}
          <DoodleCanvas
            ref={canvasRef}
            disabled={sent || timeUp}
            onInkChange={onInkChange}
            deskAction={
              <button
                className="wd-btn wd-turn-in wd-turn-in-tools"
                type="button"
                disabled={sent || sending || timeUp || !ink || !playerId}
                onClick={() => void submit("done")}
              >
                {sending ? "Sending…" : "Turn it in"}
              </button>
            }
          />
          <button
            className="wd-btn wd-turn-in wd-turn-in-sheet"
            type="button"
            disabled={sent || sending || timeUp || !ink || !playerId}
            onClick={() => void submit("done")}
          >
            {sending ? "Sending…" : "Turn it in"}
          </button>
          {timeUp && !sent && !sending ? (
            <button className="wd-btn wd-btn-secondary" type="button" onClick={() => void submit("timer")}>
              Send the page again
            </button>
          ) : null}
        </>
      )}
    </>
  );
}

function VotingRound({
  view,
  playerId,
  watching,
  onError,
  onView,
}: {
  view: PlayerView;
  playerId: string | null;
  watching: boolean;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const voted = view.you?.voted ?? false;
  const canVote = !watching && !voted && Boolean(playerId);

  return (
    <>
      <Prompt prompt={view.prompt} kicker="Pick a favorite" />
      <p className="wd-lede">
        {watching
          ? "Drawings stay anonymous. You are watching this round, so you cannot vote."
          : voted
            ? "Vote is in. Names stay hidden until the host shows the winner."
            : "Click a drawing to see it bigger. Vote for one. You cannot vote for your own."}
      </p>
      <p className="wd-count">
        {view.voteCount} of {view.playerCount} votes in
      </p>
      {view.gallery ? (
        <Gallery
          cards={view.gallery}
          canVote={canVote}
          pendingId={pendingId}
          onVote={(drawingId) => {
            if (!playerId) return;
            setPendingId(drawingId);
            onError(null);
            void postJson<{ view: PlayerView }>("/api/winter-doodles/vote", { playerId, drawingId })
              .then((result) => onView(result.view))
              .catch((err: unknown) => {
                onError(err instanceof Error ? err.message : "That vote didn't go through.");
              })
              .finally(() => setPendingId(null));
          }}
        />
      ) : null}
    </>
  );
}

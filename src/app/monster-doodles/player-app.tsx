"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useFallFestName, writeFallFestName } from "@/lib/fall-fest/player-name";
import { MAX_NAME_LENGTH, POLL_MS } from "@/lib/monster-doodles/constants";
import type { PlayerView } from "@/lib/monster-doodles/view-types";
import { DoodleCanvas, type DoodleCanvasHandle } from "./canvas";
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
import { Gallery, Podium, Prompt, Timer, Winners, liveMessage, useCountdown } from "./widgets";

export function PlayerApp() {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const storedName = usePlayerName();
  const savedName = useFallFestName();
  const { view, error, setError, apply, forget } = usePlayerPoll(playerId, hydrated);
  const remaining = useCountdown(view);
  const rejoining = useAutoRejoin(view, hydrated, playerId, storedName, apply, setError);
  const autoJoin = useSharedJoin(hydrated, savedName, playerId, view, rejoining, apply, setError);
  const waiting = !hydrated || (Boolean(playerId) && !view && !error);
  const joining = Boolean(savedName) && !autoJoin.failed && !view?.you;
  const showName = hydrated && !waiting && !rejoining && !view?.you && (!savedName || autoJoin.failed);
  const surface =
    view?.you && (view.phase === "voting" || view.phase === "results")
      ? "wall"
      : view?.you && view.phase === "podium"
        ? "board"
        : "book";
  const drawing = Boolean(view?.you && view.phase === "drawing");
  const wide = surface === "wall" || surface === "board";

  return (
    <main className={`md-shell${drawing ? " md-shell-draw" : ""}${wide ? " md-shell-wide" : ""}`}>
      <article className="md-sheet" data-surface={surface}>
        <header className="md-top">
          <p className="md-brand">
            <DoodleMark />
            Monster Doodles
          </p>
          {view?.you ? <p className="md-score">{view.you.role === "spectator" ? "Watching" : view.you.name}</p> : null}
        </header>
        <p className="md-sr" aria-live="polite">
          {liveMessage(view)}
        </p>
        {waiting || joining ? <p className="md-lede">Sharpening a pencil…</p> : null}
        {error ? (
          <p className="md-error" role="alert">
            {error}
          </p>
        ) : null}
        {hydrated && view && !view.you && rejoining ? (
          <p className="md-lede">Holding your place on the next page…</p>
        ) : null}
        {showName ? (
          <JoinForm
            started={view != null && view.phase !== "lobby"}
            staleSeat={Boolean(playerId) && view != null && view.you == null}
            initialName={savedName || storedName || ""}
            onError={setError}
            onJoined={(id, name, next) => {
              writeFallFestName(name);
              writeStoredPlayer(id, name);
              apply(next);
            }}
          />
        ) : null}
        {view?.you ? (
          <PlayerBody
            view={view}
            playerId={playerId}
            remaining={remaining}
            onError={setError}
            onView={apply}
            onLeave={() => {
              forget();
              clearStoredPlayer();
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
        const next = await getJson<PlayerView>(`/api/monster-doodles/state${query}`);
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

const doodleJoinFlights = new Map<string, Promise<{ playerId: string; view: PlayerView }>>();

function useSharedJoin(
  hydrated: boolean,
  savedName: string,
  playerId: string | null,
  view: PlayerView | null,
  rejoining: boolean,
  apply: (view: PlayerView) => void,
  setError: (message: string | null) => void,
) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hydrated || !savedName || view?.you || rejoining) return;
    if (playerId && view == null) return;
    let cancelled = false;
    let flight = doodleJoinFlights.get(savedName);
    if (!flight) {
      flight = postJson<{ playerId: string; view: PlayerView }>("/api/monster-doodles/join", { name: savedName }).finally(
        () => {
          doodleJoinFlights.delete(savedName);
        },
      );
      doodleJoinFlights.set(savedName, flight);
    }
    void flight
      .then((result) => {
        if (cancelled) return;
        const name = result.view.you?.name ?? savedName;
        writeFallFestName(name);
        writeStoredPlayer(result.playerId, name);
        apply(result.view);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFailed(true);
        setError(err instanceof Error ? err.message : "Could not join.");
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, savedName, playerId, view, rejoining, apply, setError]);

  return { failed };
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
    void postJson<{ playerId: string; view: PlayerView }>("/api/monster-doodles/join", { name })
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
  remaining,
  onError,
  onView,
  onLeave,
}: {
  view: PlayerView;
  playerId: string | null;
  remaining: number | null;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
  onLeave: () => void;
}) {
  if (!view.you) return null;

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
          <Prompt prompt={view.prompt} kicker="The ribbon" />
          <Winners winners={view.winners} />
          {view.gallery ? <Gallery cards={view.gallery} canVote={false} pendingId={null} /> : null}
        </>
      ) : null}
      {view.phase === "podium" && view.podium ? (
        <>
          <Prompt prompt={view.prompt} kicker="Scores" />
          {view.winners ? <Winners winners={view.winners} /> : null}
          <Podium places={view.podium.places} everyone={view.podium.everyone} />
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
    await postJson("/api/monster-doodles/leave", { playerId });
    onLeave();
  } catch (err) {
    onError(err instanceof Error ? err.message : "Could not leave.");
  }
}

function WatchNote() {
  return (
      <p className="md-banner">
        <strong>Next page</strong>
        This round is look-only. When the host clears the desk, you draw without signing in again.
      </p>
  );
}

function JoinForm({
  started,
  staleSeat,
  initialName,
  onError,
  onJoined,
}: {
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
      {started ? (
        <p className="md-lede">This round already started. Continue to watch. You draw next round.</p>
      ) : staleSeat ? (
        <p className="md-lede">That name isn&apos;t on this page anymore. Enter it again.</p>
      ) : null}
      <form
        className="md-form"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!trimmed || pending) return;
          setPending(true);
          onError(null);
          void postJson<{ playerId: string; view: PlayerView }>("/api/monster-doodles/join", { name: trimmed })
            .then((result) => onJoined(result.playerId, result.view.you?.name ?? trimmed, result.view))
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "Could not join.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="md-label" htmlFor="player-name">
          Enter your name
          <input
            id="player-name"
            className="md-input"
            value={name}
            placeholder="Your name"
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoCapitalize="words"
            spellCheck={false}
            autoFocus
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button className="md-btn" type="submit" disabled={pending || name.trim().length === 0}>
          {pending ? "Continuing…" : "Continue"}
        </button>
      </form>
    </>
  );
}

function Lobby({ view, onLeave }: { view: PlayerView; onLeave: () => void }) {
  const players = view.roster.filter((person) => !person.spectator);
  return (
    <>
      <Prompt prompt={view.prompt} kicker="Pencils up" />
      <h2 className="md-title md-title-sm">You&apos;re on the page, {view.you?.name}</h2>
      <p className="md-lede">
        {view.playerCount === 1 ? "Just you and the paper." : `${view.playerCount} names on the page.`} The host starts
        the clock.
      </p>
      <ul className="md-roster">
        {players.map((person) => (
          <li key={person.name}>{person.name}</li>
        ))}
      </ul>
      <button className="md-btn md-btn-ghost" type="button" onClick={onLeave}>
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
          else onError("Put some ink on the page first.");
          return;
        }
        const result = await postJson<{ view: PlayerView }>("/api/monster-doodles/drawing", { playerId, image });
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
      <div className="md-row">
        <Prompt prompt={view.prompt} kicker="Draw this" />
        {remaining != null ? <Timer remainingMs={remaining} totalMs={view.durationMs} /> : null}
      </div>
      <p className="md-count">
        {view.drawingCount} of {view.playerCount} pages in
      </p>
      {watching ? (
        <p className="md-lede">The clock is running. Your sheet is the next one.</p>
      ) : (
        <>
          {sent ? (
            <p className="md-banner">
              <strong>Torn out</strong>
              It&apos;s in. Voting starts when the host is ready.
            </p>
          ) : null}
          {note ? <p className="md-muted">{note}</p> : null}
          <DoodleCanvas ref={canvasRef} disabled={sent || timeUp} onInkChange={onInkChange} />
          <button
            className="md-btn md-turn-in"
            type="button"
            disabled={sent || sending || timeUp || !ink || !playerId}
            onClick={() => void submit("done")}
          >
            {sending ? "Sending…" : "Turn it in"}
          </button>
          {timeUp && !sent && !sending ? (
            <button className="md-btn md-btn-secondary" type="button" onClick={() => void submit("timer")}>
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
      <p className="md-lede">
        {watching
          ? "Pages stay anonymous. You can look, but this ribbon isn't yours."
          : voted
            ? "Ribbon's on. Names stay off the pages until the host pins the winner."
            : "Tap a page to look closer. Pin one ribbon. It can't be your own."}
      </p>
      <p className="md-count">
        {view.voteCount} of {view.playerCount} ribbons in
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
            void postJson<{ view: PlayerView }>("/api/monster-doodles/vote", { playerId, drawingId })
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

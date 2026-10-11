"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { readFallFestName, writeFallFestName } from "@/lib/fall-fest/player-name";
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
  const { view, error, setError, apply, forget } = usePlayerPoll(playerId, hydrated);
  const remaining = useCountdown(view);
  const rejoining = useAutoRejoin(view, hydrated, playerId, storedName, apply, setError);

  return (
    <main className="md-shell">
      <article className="md-card-panel">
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
        {!hydrated || (!view && !error) ? <p className="md-lede">Warming up the crayons…</p> : null}
        {error ? (
          <p className="md-error" role="alert">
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
          <Prompt prompt={view.prompt} kicker="Monster doodles" />
          <p className="md-lede">Saving your seat for the next round…</p>
        </>
      );
    }
    return (
      <JoinForm
        prompt={view.prompt}
        started={view.phase !== "lobby"}
        staleSeat={staleSeat}
        initialName={readFallFestName() || storedName || ""}
        onError={onError}
        onJoined={(id, name, next) => {
          writeFallFestName(name);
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
          <Prompt prompt={view.prompt} kicker="Results" />
          <Winners winners={view.winners} />
          {view.gallery ? <Gallery cards={view.gallery} canVote={false} pendingId={null} /> : null}
        </>
      ) : null}
      {view.phase === "podium" && view.podium ? (
        <>
          <Prompt prompt={view.prompt} kicker="That's a wrap" />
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
      <strong>You&apos;re in for the next game</strong>
      This round is watch-only. When the host resets, you&apos;ll be a player without joining again.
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
      <p className="md-kicker">Live · unlisted</p>
      <Prompt prompt={prompt} kicker="Tonight's doodle" />
      <p className="md-lede">
        {started
          ? "This round already started. Join to watch the gallery — you'll draw on the next game."
          : staleSeat
            ? "That seat isn't in this game anymore. Join again with your name."
            : "Type your name. The host starts when the room is ready. No account needed."}
      </p>
      <form
        className="md-form"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!trimmed) return;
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
          Your name
          <input
            id="player-name"
            className="md-input"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoCapitalize="words"
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button className="md-btn" type="submit" disabled={pending}>
          {pending ? "Joining…" : started ? "Watch this round" : "Join the game"}
        </button>
      </form>
    </>
  );
}

function Lobby({ view, onLeave }: { view: PlayerView; onLeave: () => void }) {
  const players = view.roster.filter((person) => !person.spectator);
  return (
    <>
      <Prompt prompt={view.prompt} kicker="Get ready to draw" />
      <h2 className="md-title md-title-sm">You&apos;re in, {view.you?.name}</h2>
      <p className="md-lede">
        {view.playerCount === 1
          ? "You're the first one here."
          : `${view.playerCount} players are at the table.`}{" "}
        The host will start the round.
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
          if (reason === "timer") setNote("Time's up. A blank page stays out of the gallery.");
          else onError("Draw something first.");
          return;
        }
        const result = await postJson<{ view: PlayerView }>("/api/monster-doodles/drawing", { playerId, image });
        onView(result.view);
        setNote(reason === "timer" ? "Time's up — your doodle is in." : "Doodle turned in.");
      } catch (err) {
        if (err instanceof RequestError && err.status === 409) {
          setNote("Your doodle is already in.");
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
        {view.drawingCount} of {view.playerCount} doodles in
      </p>
      {watching ? (
        <p className="md-lede">Hang out and watch the clock. You&apos;ll draw next time.</p>
      ) : (
        <>
          {sent ? (
            <p className="md-banner">
              <strong>Turned in</strong>
              Eyes up — voting opens when the host is ready.
            </p>
          ) : null}
          {note ? <p className="md-muted">{note}</p> : null}
          <DoodleCanvas ref={canvasRef} disabled={sent || timeUp} onInkChange={onInkChange} />
          <button
            className="md-btn"
            type="button"
            disabled={sent || sending || timeUp || !ink || !playerId}
            onClick={() => void submit("done")}
          >
            {sending ? "Sending…" : "I'm done"}
          </button>
          {timeUp && !sent && !sending ? (
            <button className="md-btn md-btn-secondary" type="button" onClick={() => void submit("timer")}>
              Send again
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
      <Prompt prompt={view.prompt} kicker="Vote for the funniest" />
      <p className="md-lede">
        {watching
          ? "Doodles stay anonymous. You can look, but this vote isn't yours."
          : voted
            ? "Vote's in. Names stay hidden until the host reveals the winner."
            : "Tap a doodle to enlarge it. You get one vote, and it can't be your own."}
      </p>
      <p className="md-count">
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

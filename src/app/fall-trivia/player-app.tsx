"use client";

import { useCallback, useEffect, useState } from "react";

import { MAX_NAME_LENGTH } from "@/lib/fall-trivia/constants";
import { readFallFestName, writeFallFestName } from "@/lib/fall-fest/player-name";
import type { PlayerView } from "@/lib/fall-trivia/view-types";
import {
  clearStoredPlayerId,
  getJson,
  postJson,
  useHydrated,
  usePlayerId,
  writeStoredPlayerId,
} from "./client";
import { PumpkinMark } from "./decorations";
import {
  Leaderboard,
  Options,
  Podium,
  ResultBanner,
  Timer,
  liveMessage,
  useCountdown,
} from "./widgets";

export function PlayerApp() {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const { view, error, setError, apply, forget } = usePlayerPoll(playerId, hydrated);
  const remaining = useCountdown(view);

  return (
    <main className="ft-shell">
      <article className="ft-card">
        <header className="ft-top">
          <p className="ft-brand">
            <PumpkinMark />
            Fall Trivia
          </p>
          {view?.you ? (
            <p className="ft-score">You · {view.you.score.toLocaleString("en-US")}</p>
          ) : null}
        </header>
        <p className="ft-sr" aria-live="polite">
          {liveMessage(view)}
        </p>
        {!hydrated || (!view && !error) ? <p className="ft-lede">Loading the patch…</p> : null}
        {error ? (
          <p className="ft-error" role="alert">
            {error}
          </p>
        ) : null}
        {view ? (
          <PlayerBody
            view={view}
            playerId={playerId}
            remaining={remaining}
            staleSeat={Boolean(playerId) && view.you == null}
            onError={setError}
            onView={apply}
            onLeave={() => {
              forget();
              clearStoredPlayerId();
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
        const next = await getJson<PlayerView>(`/api/fall-trivia/state${query}`);
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Having trouble reaching the game. Retrying…");
        }
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void pull(), 1000);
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

function PlayerBody({
  view,
  playerId,
  remaining,
  staleSeat,
  onError,
  onView,
  onLeave,
}: {
  view: PlayerView;
  playerId: string | null;
  remaining: number | null;
  staleSeat: boolean;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
  onLeave: () => void;
}) {
  if (!view.you) {
    return (
      <JoinForm
        staleSeat={staleSeat}
        onError={onError}
        onJoined={(id, next) => {
          writeStoredPlayerId(id);
          onView(next);
        }}
      />
    );
  }

  if (view.phase === "lobby") {
    return (
      <Lobby
        view={view}
        onLeave={async () => {
          if (!playerId) return;
          try {
            await postJson("/api/fall-trivia/leave", { playerId });
            onLeave();
          } catch (err) {
            onError(err instanceof Error ? err.message : "Could not leave.");
          }
        }}
      />
    );
  }

  if (view.phase === "wager") {
    return <WagerForm view={view} playerId={playerId} onError={onError} onView={onView} />;
  }

  if (view.phase === "podium" && view.podium) {
    return (
      <>
        <ResultBanner view={view} />
        <Podium places={view.podium.places} everyone={view.podium.everyone} />
      </>
    );
  }

  if (view.phase === "reveal") {
    return (
      <>
        <QuestionHeader view={view} remaining={null} />
        <ResultBanner view={view} />
        {view.question?.options ? (
          <Options
            options={view.question.options}
            picked={view.you.answerIndex}
            correctIndex={view.reveal?.correctIndex ?? null}
            disabled
          />
        ) : null}
        {view.leaderboard ? <Leaderboard title="Leaderboard" rows={view.leaderboard} /> : null}
      </>
    );
  }

  return (
    <QuestionPlay
      view={view}
      playerId={playerId}
      remaining={remaining}
      onError={onError}
      onView={onView}
    />
  );
}

function JoinForm({
  staleSeat,
  onError,
  onJoined,
}: {
  staleSeat: boolean;
  onError: (message: string | null) => void;
  onJoined: (playerId: string, view: PlayerView) => void;
}) {
  const [name, setName] = useState(readFallFestName);
  const [pending, setPending] = useState(false);

  return (
    <>
      <p className="ft-kicker">Live · unlisted</p>
      <h1 className="ft-title">Grab a seat</h1>
      <p className="ft-lede">
        {staleSeat
          ? "That seat isn't in this game anymore. Join again with your name."
          : "Type your name. The host will start when the room is ready. No account needed."}
      </p>
      <form
        className="ft-form"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          onError(null);
          void postJson<{ playerId: string; view: PlayerView }>("/api/fall-trivia/join", { name })
            .then((result) => {
              writeFallFestName(result.view.you?.name ?? name);
              onJoined(result.playerId, result.view);
            })
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "Could not join.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="ft-label" htmlFor="player-name">
          Your name
          <input
            id="player-name"
            className="ft-input"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoCapitalize="words"
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button className="ft-btn" type="submit" disabled={pending}>
          {pending ? "Joining…" : "Join the game"}
        </button>
      </form>
    </>
  );
}

function Lobby({ view, onLeave }: { view: PlayerView; onLeave: () => void }) {
  return (
    <>
      <p className="ft-kicker">Lobby</p>
      <h1 className="ft-title">You&apos;re in, {view.you?.name}</h1>
      <p className="ft-lede">
        {view.playerCount === 1
          ? "You're the first one here. Others will pop in beside you."
          : `${view.playerCount} people are in the patch.`}{" "}
        The host starts the first question.
      </p>
      <ul className="ft-roster">
        {view.roster.map((player) => (
          <li key={player.name}>{player.name}</li>
        ))}
      </ul>
      <button className="ft-btn ft-btn-ghost" type="button" onClick={onLeave}>
        That&apos;s not my name
      </button>
    </>
  );
}

function QuestionHeader({ view, remaining }: { view: PlayerView; remaining: number | null }) {
  return (
    <div className="ft-row">
      <div>
        <p className="ft-kicker">
          {view.question?.category} · Question {view.questionNumber} of {view.questionCount}
        </p>
      </div>
      {remaining != null ? <Timer remainingMs={remaining} totalMs={view.durationMs} /> : null}
    </div>
  );
}

function QuestionPlay({
  view,
  playerId,
  remaining,
  onError,
  onView,
}: {
  view: PlayerView;
  playerId: string | null;
  remaining: number | null;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
}) {
  const [pending, setPending] = useState(false);
  const locked = view.you?.answerIndex != null;
  const timeUp = (remaining ?? 0) <= 0;
  const options = view.question?.options;

  return (
    <>
      <QuestionHeader view={view} remaining={remaining} />
      <h1 className="ft-prompt">{view.question?.prompt}</h1>
      {locked ? (
        <p className="ft-banner">
          <strong>Locked in</strong>
          No take-backs. Eyes up for the reveal.
        </p>
      ) : null}
      {timeUp && !locked ? (
        <p className="ft-banner">
          <strong>Time&apos;s up</strong>
          This one will score as no answer.
        </p>
      ) : null}
      {options ? (
        <Options
          options={options}
          picked={view.you?.answerIndex ?? null}
          correctIndex={null}
          disabled={locked || timeUp || pending || !playerId}
          onPick={(optionIndex) => {
            if (!playerId) return;
            setPending(true);
            onError(null);
            void postJson<{ view: PlayerView }>("/api/fall-trivia/answer", { playerId, optionIndex })
              .then((result) => onView(result.view))
              .catch((err: unknown) => {
                onError(err instanceof Error ? err.message : "That answer didn't go through.");
              })
              .finally(() => setPending(false));
          }}
        />
      ) : null}
    </>
  );
}

function WagerForm({
  view,
  playerId,
  onError,
  onView,
}: {
  view: PlayerView;
  playerId: string | null;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
}) {
  const max = view.you?.score ?? 0;
  const [amount, setAmount] = useState(view.you?.wager ?? 0);
  const [pending, setPending] = useState(false);
  const locked = view.you?.wager != null;

  function choose(next: number) {
    setAmount(Math.max(0, Math.min(max, next)));
  }

  return (
    <>
      <p className="ft-kicker">Question 10 of 10 · wager</p>
      <h1 className="ft-title">Bet, then look</h1>
      <p className="ft-lede">
        The question stays hidden. You only get the category. A correct answer adds your wager. A
        miss, or no answer, subtracts it. No speed bonus.
      </p>
      <p className="ft-banner">
        <strong>{view.question?.category}</strong>
        Your score: {(view.you?.score ?? 0).toLocaleString("en-US")}
      </p>
      <p className="ft-wager-readout" aria-live="polite">
        {amount.toLocaleString("en-US")}
      </p>
      {max > 0 ? (
        <>
          <label className="ft-label" htmlFor="wager">
            Wager from 0 to {max.toLocaleString("en-US")}
            <input
              id="wager"
              className="ft-slider"
              type="range"
              min={0}
              max={max}
              step={1}
              value={amount}
              onChange={(event) => choose(Number(event.target.value))}
            />
          </label>
          <div className="ft-quick">
            <button className="ft-btn ft-btn-secondary" type="button" onClick={() => choose(0)}>
              Safe
            </button>
            <button
              className="ft-btn ft-btn-secondary"
              type="button"
              onClick={() => choose(Math.floor(max / 2))}
            >
              Half
            </button>
            <button className="ft-btn ft-btn-secondary" type="button" onClick={() => choose(max)}>
              All in
            </button>
          </div>
        </>
      ) : (
        <p className="ft-muted">You&apos;re at 0 points, so this bet stays at 0.</p>
      )}
      <button
        className="ft-btn"
        type="button"
        disabled={pending || !playerId}
        onClick={() => {
          if (!playerId) return;
          setPending(true);
          onError(null);
          void postJson<{ view: PlayerView }>("/api/fall-trivia/wager", { playerId, amount })
            .then((result) => onView(result.view))
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "Could not lock that wager.");
            })
            .finally(() => setPending(false));
        }}
      >
        {pending ? "Locking…" : locked ? "Update wager" : "Lock in wager"}
      </button>
    </>
  );
}

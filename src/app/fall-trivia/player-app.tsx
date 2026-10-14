"use client";

import { useCallback, useEffect, useState } from "react";

import { MAX_NAME_LENGTH } from "@/lib/fall-trivia/constants";
import { useFallFestName, writeFallFestName } from "@/lib/fall-fest/player-name";
import type { PlayerView } from "@/lib/fall-trivia/view-types";
import {
  clearStoredPlayerId,
  getJson,
  postJson,
  useHydrated,
  usePlayerId,
  writeStoredPlayerId,
} from "./client";
import { ShowMast } from "./decorations";
import {
  Chyron,
  FlipReadout,
  Leaderboard,
  Options,
  Podium,
  ResultBanner,
  liveMessage,
  useCountdown,
} from "./widgets";

export function PlayerApp() {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const savedName = useFallFestName();
  const { view, error, setError, apply, forget } = usePlayerPoll(playerId, hydrated);
  const remaining = useCountdown(view);
  const autoJoin = useSharedJoin(hydrated, savedName, playerId, view, error, apply, setError);
  const waiting = !hydrated || (Boolean(playerId) && !view && !error);
  const joining = Boolean(savedName) && !autoJoin.failed && !view?.you;
  const showName = hydrated && !waiting && !view?.you && (!savedName || autoJoin.failed);

  return (
    <main className="ft-shell">
      <div className="ft-frame">
        <article className="ft-desk">
          <ShowMast
            eyebrow="Live from the studio"
            plate={
              view?.you ? (
                <p className="ft-liveplate">
                  <span className="ft-liveplate-k">Your score</span>
                  <FlipReadout
                    value={view.you.score.toLocaleString("en-US")}
                    label={`Your score ${view.you.score.toLocaleString("en-US")}`}
                  />
                </p>
              ) : (
                <p className="ft-liveplate">
                  <span className="ft-liveplate-k">Studio</span>
                  <span className="ft-liveplate-v">Live</span>
                </p>
              )
            }
          />
          <p className="ft-sr" aria-live="polite">
            {liveMessage(view)}
          </p>
          {waiting || joining ? <p className="ft-lede">Stand by…</p> : null}
          {error ? (
            <p className="ft-error" role="alert">
              {error}
            </p>
          ) : null}
          {showName ? (
            <JoinForm
              initialName={savedName}
              staleSeat={Boolean(playerId) && view != null && view.you == null}
              onError={setError}
              onJoined={(id, next) => {
                writeStoredPlayerId(id);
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
                clearStoredPlayerId();
              }}
            />
          ) : null}
        </article>
      </div>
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

const triviaJoinFlights = new Map<string, Promise<{ playerId: string; view: PlayerView }>>();

function useSharedJoin(
  hydrated: boolean,
  savedName: string,
  playerId: string | null,
  view: PlayerView | null,
  error: string | null,
  apply: (view: PlayerView) => void,
  setError: (message: string | null) => void,
) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hydrated || !savedName || view?.you) return;
    if (playerId && view == null && !error) return;
    let cancelled = false;
    let flight = triviaJoinFlights.get(savedName);
    if (!flight) {
      flight = postJson<{ playerId: string; view: PlayerView }>("/api/fall-trivia/join", { name: savedName }).finally(
        () => {
          triviaJoinFlights.delete(savedName);
        },
      );
      triviaJoinFlights.set(savedName, flight);
    }
    void flight
      .then((result) => {
        if (cancelled) return;
        writeFallFestName(result.view.you?.name ?? savedName);
        writeStoredPlayerId(result.playerId);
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
  }, [hydrated, savedName, playerId, view, error, apply, setError]);

  return { failed };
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
        <h1 className="ft-prompt">{view.question?.prompt}</h1>
        <ResultBanner view={view} />
        {view.question?.options ? (
          <Options
            options={view.question.options}
            picked={view.you.answerIndex}
            correctIndex={view.reveal?.correctIndex ?? null}
            disabled
          />
        ) : null}
        {view.leaderboard ? <Leaderboard title="Scoreboard" rows={view.leaderboard} /> : null}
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
  initialName,
  staleSeat,
  onError,
  onJoined,
}: {
  initialName: string;
  staleSeat: boolean;
  onError: (message: string | null) => void;
  onJoined: (playerId: string, view: PlayerView) => void;
}) {
  const [name, setName] = useState(initialName);
  const [pending, setPending] = useState(false);

  return (
    <>
      {staleSeat ? <p className="ft-lede">That name isn&apos;t on this show anymore. Enter it again.</p> : null}
      <form
        className="ft-form"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!trimmed || pending) return;
          setPending(true);
          onError(null);
          void postJson<{ playerId: string; view: PlayerView }>("/api/fall-trivia/join", { name: trimmed })
            .then((result) => {
              writeFallFestName(result.view.you?.name ?? trimmed);
              onJoined(result.playerId, result.view);
            })
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "Could not join.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="ft-label" htmlFor="player-name">
          Enter your name
          <input
            id="player-name"
            className="ft-input"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoCapitalize="words"
            spellCheck={false}
            placeholder="Your name"
            autoFocus
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button className="ft-key ft-key-go" type="submit" disabled={pending || name.trim().length === 0}>
          {pending ? "Continuing…" : "Continue"}
        </button>
      </form>
    </>
  );
}

function Lobby({ view, onLeave }: { view: PlayerView; onLeave: () => void }) {
  return (
    <>
      <p className="ft-kicker">In the studio</p>
      <h1 className="ft-title">You&apos;re on, {view.you?.name}</h1>
      <p className="ft-lede">
        {view.playerCount === 1
          ? "First one in the studio. The others will take their seats."
          : `${view.playerCount} contestants on the call.`}{" "}
        The host opens question one.
      </p>
      <ul className="ft-roster">
        {view.roster.map((player) => (
          <li key={player.name}>{player.name}</li>
        ))}
      </ul>
      <button className="ft-textbtn" type="button" onClick={onLeave}>
        That&apos;s not my name
      </button>
    </>
  );
}

function QuestionHeader({ view, remaining }: { view: PlayerView; remaining: number | null }) {
  return (
    <Chyron
      category={view.question?.category}
      questionNumber={view.questionNumber}
      questionCount={view.questionCount}
      remaining={remaining}
      totalMs={view.durationMs}
    />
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
      {view.scoring === "wager" && view.you?.wager != null ? (
        <p className="ft-stake">
          Stake on the board <strong>{view.you.wager.toLocaleString("en-US")}</strong>
        </p>
      ) : null}
      {locked ? (
        <p className="ft-plate">
          <strong>Locked in</strong>
          No take-backs. Eyes on the host.
        </p>
      ) : null}
      {timeUp && !locked ? (
        <p className="ft-plate">
          <strong>Time&apos;s up</strong>
          This one scores as no answer.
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
      <p className="ft-kicker">Question 10 of 10</p>
      <h1 className="ft-title">Double or nothing</h1>
      <p className="ft-lede">
        The question stays in the envelope. You only see the category. A right answer adds your stake.
        A miss, or no answer, takes it away. No speed bonus.
      </p>
      <div className="ft-envelope">
        <p className="ft-kicker">In the envelope</p>
        <p className="ft-envelope-cat">{view.question?.category}</p>
        <p className="ft-envelope-score">Your score {(view.you?.score ?? 0).toLocaleString("en-US")}</p>
      </div>
      <p className="ft-stake-label">Your stake</p>
      <div className="ft-stake-readout" aria-live="polite">
        <FlipReadout value={amount.toLocaleString("en-US")} label={`Stake ${amount.toLocaleString("en-US")}`} />
      </div>
      {max > 0 ? (
        <>
          <label className="ft-label" htmlFor="wager">
            Stake, from 0 to {max.toLocaleString("en-US")}
            <input
              id="wager"
              className="ft-fader"
              type="range"
              min={0}
              max={max}
              step={1}
              value={amount}
              onChange={(event) => choose(Number(event.target.value))}
            />
          </label>
          <div className="ft-quick">
            <button className="ft-key" type="button" onClick={() => choose(0)}>
              Safe
            </button>
            <button className="ft-key" type="button" onClick={() => choose(Math.floor(max / 2))}>
              Half
            </button>
            <button className="ft-key" type="button" onClick={() => choose(max)}>
              All in
            </button>
          </div>
        </>
      ) : (
        <p className="ft-muted">You&apos;re at 0, so the stake stays at 0.</p>
      )}
      <button
        className="ft-key ft-key-go"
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
        {pending ? "Locking…" : locked ? "Update stake" : "Lock the stake"}
      </button>
    </>
  );
}

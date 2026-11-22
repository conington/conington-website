"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { MAX_NAME_LENGTH } from "@/lib/winter-trivia/constants";
import { clearWinterName, readWinterName, useWinterName, writeWinterName } from "@/lib/winter-games/player-name";
import type { PlayerView } from "@/lib/winter-trivia/view-types";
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

/**
 * On the one player link (/winter-games/play) `autoJoin` joins with the name the
 * browser saved, and `embedded` hides the link back to the games list.
 */
export function PlayerApp({ autoJoin = false, embedded = false }: { autoJoin?: boolean; embedded?: boolean } = {}) {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const { view, error, setError, apply, forget } = usePlayerPoll(playerId, hydrated);
  const remaining = useCountdown(view);
  const joining = useAutoJoin(autoJoin && hydrated, view, setError, (id, next) => {
    writeStoredPlayerId(id);
    apply(next);
  });

  useEffect(() => {
    if (!view || !playerId || view.you) return;
    clearStoredPlayerId();
    setError(null);
  }, [view, playerId, setError]);

  return (
    <main className="wt-shell">
      <div className="wt-frame">
        <article className="wt-desk">
          {embedded ? null : (
            <p className="wt-back">
              <Link href="/winter-games">← All Winter Games</Link>
            </p>
          )}
          <ShowMast
            eyebrow="Live from the North Pole"
            plate={
              view?.you ? (
                <p className="wt-liveplate">
                  <span className="wt-liveplate-k">Your score</span>
                  <FlipReadout
                    value={view.you.score.toLocaleString("en-US")}
                    label={`Your score ${view.you.score.toLocaleString("en-US")}`}
                  />
                </p>
              ) : (
                <p className="wt-liveplate">
                  <span className="wt-liveplate-k">Holiday</span>
                  <span className="wt-liveplate-v">Live</span>
                </p>
              )
            }
          />
          <p className="wt-sr" aria-live="polite">
            {liveMessage(view)}
          </p>
          {!hydrated || (!view && !error) ? <p className="wt-lede">Stand by…</p> : null}
          {error ? (
            <p className="wt-error" role="alert">
              {error}
            </p>
          ) : null}
          {view && joining ? <p className="wt-lede">Taking your seat…</p> : null}
          {view && !joining ? (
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
                // On the one player link a saved name would rejoin right away, so forget it too.
                if (autoJoin) clearWinterName();
              }}
            />
          ) : null}
        </article>
      </div>
    </main>
  );
}

/** Joins once with the saved name. If that fails (say the name is taken), the normal form shows with the reason. */
function useAutoJoin(
  enabled: boolean,
  view: PlayerView | null,
  onError: (message: string | null) => void,
  onJoined: (id: string, view: PlayerView) => void,
): boolean {
  const savedName = useWinterName();
  const tried = useRef(false);
  const joinedRef = useRef(onJoined);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    joinedRef.current = onJoined;
  });
  const inGame = Boolean(view?.you);
  useEffect(() => {
    if (inGame) {
      tried.current = false;
      return;
    }
    if (!enabled || !view || tried.current || !savedName) return;
    tried.current = true;
    void postJson<{ playerId: string; view: PlayerView }>("/api/winter-trivia/join", { name: savedName })
      .then((result) => {
        setFailed(false);
        joinedRef.current(result.playerId, result.view);
      })
      .catch((err: unknown) => {
        setFailed(true);
        onError(err instanceof Error ? err.message : "Could not join.");
      });
  }, [enabled, view, inGame, savedName, onError]);
  return enabled && view != null && !inGame && Boolean(savedName) && !failed;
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
        const next = await getJson<PlayerView>(`/api/winter-trivia/state${query}`);
        if (!cancelled) apply(next);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Having trouble reaching the game. Retrying…";
        if (!cancelled && message === "You're not in this game.") {
          clearStoredPlayerId();
          setError(null);
        } else if (!cancelled) {
          setError(message);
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
            await postJson("/api/winter-trivia/leave", { playerId });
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
        <h1 className="wt-prompt">{view.question?.prompt}</h1>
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
  staleSeat,
  onError,
  onJoined,
}: {
  staleSeat: boolean;
  onError: (message: string | null) => void;
  onJoined: (playerId: string, view: PlayerView) => void;
}) {
  const [name, setName] = useState(readWinterName);
  const [pending, setPending] = useState(false);

  return (
    <>
      <p className="wt-kicker">Before we go on</p>
      <h1 className="wt-title">Take your seat</h1>
      <p className="wt-lede">
        {staleSeat
          ? "That name is not in this game anymore. Join again."
          : "Write the name you want on the board. The host starts when everyone is in."}
      </p>
      <form
        className="wt-form"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          onError(null);
          void postJson<{ playerId: string; view: PlayerView }>("/api/winter-trivia/join", { name })
            .then((result) => {
              writeWinterName(result.view.you?.name ?? name);
              onJoined(result.playerId, result.view);
            })
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "Could not join.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="wt-label" htmlFor="player-name">
          Name on the board
          <input
            id="player-name"
            className="wt-input"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            autoCapitalize="words"
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button className="wt-key wt-key-go" type="submit" disabled={pending}>
          {pending ? "Joining…" : "Take your seat"}
        </button>
      </form>
    </>
  );
}

function Lobby({ view, onLeave }: { view: PlayerView; onLeave: () => void }) {
  return (
    <>
      <p className="wt-kicker">In the game</p>
      <h1 className="wt-title">You&apos;re on, {view.you?.name}</h1>
      <p className="wt-lede">
        {view.playerCount === 1
          ? "You are the first one here. The others are on their way."
          : `${view.playerCount} contestants on the call.`}{" "}
        The host opens question one.
      </p>
      <ul className="wt-roster">
        {view.roster.map((player) => (
          <li key={player.name}>{player.name}</li>
        ))}
      </ul>
      <button className="wt-textbtn" type="button" onClick={onLeave}>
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
      <h1 className="wt-prompt">{view.question?.prompt}</h1>
      {view.scoring === "wager" && view.you?.wager != null ? (
        <p className="wt-stake">
          Stake on the board <strong>{view.you.wager.toLocaleString("en-US")}</strong>
        </p>
      ) : null}
      {locked ? (
        <p className="wt-plate">
          <strong>Locked in</strong>
          No take-backs. Eyes on the host.
        </p>
      ) : null}
      {timeUp && !locked ? (
        <p className="wt-plate">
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
            void postJson<{ view: PlayerView }>("/api/winter-trivia/answer", { playerId, optionIndex })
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
      <p className="wt-kicker">Question 10 of 10</p>
      <h1 className="wt-title">Double or nothing</h1>
      <p className="wt-lede">
        The question stays in the envelope. You only see the category. A right answer adds your stake.
        A miss, or no answer, takes it away. No speed bonus.
      </p>
      <div className="wt-envelope">
        <p className="wt-kicker">In the envelope</p>
        <p className="wt-envelope-cat">{view.question?.category}</p>
        <p className="wt-envelope-score">Your score {(view.you?.score ?? 0).toLocaleString("en-US")}</p>
      </div>
      <p className="wt-stake-label">Your stake</p>
      <div className="wt-stake-readout" aria-live="polite">
        <FlipReadout value={amount.toLocaleString("en-US")} label={`Stake ${amount.toLocaleString("en-US")}`} />
      </div>
      {max > 0 ? (
        <>
          <label className="wt-label" htmlFor="wager">
            Stake, from 0 to {max.toLocaleString("en-US")}
            <input
              id="wager"
              className="wt-fader"
              type="range"
              min={0}
              max={max}
              step={1}
              value={amount}
              onChange={(event) => choose(Number(event.target.value))}
            />
          </label>
          <div className="wt-quick">
            <button className="wt-key" type="button" onClick={() => choose(0)}>
              Safe
            </button>
            <button className="wt-key" type="button" onClick={() => choose(Math.floor(max / 2))}>
              Half
            </button>
            <button className="wt-key" type="button" onClick={() => choose(max)}>
              All in
            </button>
          </div>
        </>
      ) : (
        <p className="wt-muted">You&apos;re at 0, so the stake stays at 0.</p>
      )}
      <button
        className="wt-key wt-key-go"
        type="button"
        disabled={pending || !playerId}
        onClick={() => {
          if (!playerId) return;
          setPending(true);
          onError(null);
          void postJson<{ view: PlayerView }>("/api/winter-trivia/wager", { playerId, amount })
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

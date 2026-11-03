"use client";

import { useCallback, useEffect, useState } from "react";

import type { HostActionName, HostView } from "@/lib/fall-trivia/view-types";
import {
  RequestError,
  clearStoredHostCode,
  getJson,
  postJson,
  useHostCode,
  useHydrated,
  writeStoredHostCode,
} from "./client";
import { ShowMast } from "./decorations";
import { Chyron, DidYouKnow, FlipReadout, Leaderboard, Options, Podium, useCountdown } from "./widgets";

export function HostApp({ hostCodeConfigured }: { hostCodeConfigured: boolean }) {
  const hydrated = useHydrated();
  const code = useHostCode();
  const { view, error, setError, apply } = useHostPoll(code, hydrated && hostCodeConfigured);

  if (!hostCodeConfigured) {
    return (
      <main className="ft-shell ft-shell-host">
        <div className="ft-frame">
          <section className="ft-desk ft-desk-host">
            <ShowMast eyebrow="From the crypt" plate={<HostPlate />} />
            <p className="ft-kicker">Booth</p>
            <h1 className="ft-title">The booth is dark</h1>
            <p className="ft-lede">
              Add TRIVIA_HOST_CODE in the project settings, then refresh the booth.
            </p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="ft-shell ft-shell-host">
      <div className="ft-frame">
        <section className="ft-desk ft-desk-host">
          <ShowMast eyebrow="From the crypt" plate={<HostPlate />} />
          {error ? (
            <p className="ft-error" role="alert">
              {error}
            </p>
          ) : null}
          {!hydrated || (code && !view && !error) ? <p className="ft-lede">Opening the booth…</p> : null}
          {hydrated && !code ? (
            <HostGate
              onUnlocked={(nextCode, nextView) => {
                writeStoredHostCode(nextCode);
                apply(nextView);
              }}
              onError={setError}
            />
          ) : null}
          {view && code ? (
            <HostBoard
              view={view}
              code={code}
              onError={setError}
              onView={apply}
              onLock={() => {
                clearStoredHostCode();
                setError(null);
              }}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}

function HostPlate() {
  return (
    <p className="ft-liveplate">
      <span className="ft-liveplate-k">Booth</span>
      <span className="ft-liveplate-v">Host</span>
    </p>
  );
}

function useHostPoll(code: string | null, enabled: boolean) {
  const [view, setView] = useState<HostView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((next: HostView) => {
    setView((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);

  useEffect(() => {
    if (!enabled || !code) return;
    let cancelled = false;
    let timer = 0;
    const headers = { "x-trivia-host-code": code };
    const pull = async () => {
      try {
        const next = await getJson<HostView>("/api/fall-trivia/host", headers);
        if (!cancelled) apply(next);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof RequestError && err.status === 401) clearStoredHostCode();
        setError(err instanceof Error ? err.message : "Having trouble reaching the game. Retrying…");
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void pull(), 1000);
      }
    };
    void pull();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, code, apply]);

  return { view, error, setError, apply };
}

function HostGate({
  onUnlocked,
  onError,
}: {
  onUnlocked: (code: string, view: HostView) => void;
  onError: (message: string | null) => void;
}) {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <>
      <p className="ft-kicker">Booth</p>
      <h1 className="ft-title">Open the booth</h1>
      <p className="ft-lede">
        Players never see this code. Keep it in the booth, and turn the screen to the room when the
        board goes up.
      </p>
      <form
        className="ft-form"
        onSubmit={(event) => {
          event.preventDefault();
          const nextCode = draft.trim();
          if (!nextCode) return;
          setPending(true);
          onError(null);
          void getJson<HostView>("/api/fall-trivia/host", { "x-trivia-host-code": nextCode })
            .then((nextView) => onUnlocked(nextCode, nextView))
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "That code didn't work.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="ft-label" htmlFor="host-code">
          Host code
          <input
            id="host-code"
            className="ft-input"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required
          />
        </label>
        <button className="ft-key ft-key-go" type="submit" disabled={pending}>
          {pending ? "Checking…" : "Open the booth"}
        </button>
      </form>
    </>
  );
}

function advanceFor(view: HostView): { action: HostActionName; label: string } | null {
  if (view.phase === "reveal" && view.questionNumber != null && view.questionNumber < 9) {
    return { action: "next", label: "Next question" };
  }
  if (view.phase === "reveal" && view.questionNumber === 9) {
    return { action: "open-wager", label: "Open the wager" };
  }
  if (view.phase === "wager") {
    return { action: "show-question", label: "Show question" };
  }
  return null;
}

function HostBoard({
  view,
  code,
  onError,
  onView,
  onLock,
}: {
  view: HostView;
  code: string;
  onError: (message: string | null) => void;
  onView: (view: HostView) => void;
  onLock: () => void;
}) {
  const remaining = useCountdown(view);
  const [pending, setPending] = useState<HostActionName | null>(null);
  const [confirm, setConfirm] = useState<null | "reset" | "reveal">(null);
  const advance = advanceFor(view);
  const headers = { "x-trivia-host-code": code };

  function run(action: HostActionName) {
    setPending(action);
    setConfirm(null);
    onError(null);
    void postJson<{ view: HostView }>("/api/fall-trivia/host", { action }, headers)
      .then((result) => onView(result.view))
      .catch((err: unknown) => {
        onError(err instanceof Error ? err.message : "That didn't work.");
      })
      .finally(() => setPending(null));
  }

  function requestReveal() {
    const timeLeft = (remaining ?? view.remainingMs ?? 0) > 0;
    const everyoneIn = view.playerCount > 0 && view.answerCount >= view.playerCount;
    if (timeLeft && !everyoneIn) {
      setConfirm("reveal");
      return;
    }
    run("reveal");
  }

  const countLabel =
    view.phase === "lobby"
      ? `${view.playerCount} joined`
      : view.phase === "wager"
        ? `${view.wagerCount} of ${view.playerCount} wagers in`
        : view.phase === "question"
          ? `${view.answerCount} of ${view.playerCount} answers in`
          : `${view.playerCount} players`;

  const showBoard = view.phase !== "podium";

  return (
    <div className={`ft-host${showBoard ? "" : " is-over"}`}>
      <div className="ft-play">
        {view.phase === "lobby" ? (
          <div className="ft-cue">
            <p className="ft-kicker">Lobby</p>
            <h1 className="ft-title">Waiting on the studio</h1>
            <p className="ft-tally ft-tally-lg">{countLabel}</p>
          </div>
        ) : null}

        {view.phase === "wager" ? (
          <div className="ft-cue">
            <p className="ft-kicker">Question 10 · double or nothing</p>
            <h1 className="ft-title">{view.question?.category}</h1>
            <p className="ft-lede">
              Contestants see the category only. When the stakes are in, show the question.
            </p>
            <p className="ft-tally">{countLabel}</p>
          </div>
        ) : null}

        {view.phase === "question" || view.phase === "reveal" ? (
          <div className="ft-cue">
            <Chyron
              category={view.question?.category}
              questionNumber={view.questionNumber}
              questionCount={view.questionCount}
              remaining={view.phase === "question" ? remaining : null}
              totalMs={view.durationMs}
              largeClock
            />
            <h1 className="ft-prompt">{view.question?.prompt}</h1>
            <p className="ft-tally">{countLabel}</p>
            {view.question?.options ? (
              <Options
                options={view.question.options}
                picked={null}
                correctIndex={view.reveal?.correctIndex ?? null}
                disabled
              />
            ) : null}
            {view.reveal ? <DidYouKnow fact={view.reveal.funFact} /> : null}
          </div>
        ) : null}

        {view.leaderboard ? <Leaderboard title="Scoreboard" rows={view.leaderboard} /> : null}
        {view.podium ? (
          <>
            {view.reveal ? (
              <div className="ft-cue ft-cue-answer">
                <p className="ft-kicker">The answer</p>
                <p className="ft-answer-call">{view.question?.options?.[view.reveal.correctIndex]}</p>
                <DidYouKnow fact={view.reveal.funFact} />
              </div>
            ) : null}
            <Podium places={view.podium.places} everyone={view.podium.everyone} />
          </>
        ) : null}
      </div>
      <div className="ft-controls">
        {confirm === "reset" ? (
          <div className="ft-slate" role="dialog" aria-labelledby="reset-title">
            <h2 id="reset-title" className="ft-title ft-title-sm">
              Reset the game for everyone?
            </h2>
            <p>Scores go back to zero and all contestants are removed. Players rejoin from the Fall Trivia page.</p>
            <div className="ft-confirm-actions">
              <button className="ft-key" type="button" onClick={() => setConfirm(null)} autoFocus>
                Keep playing
              </button>
              <button className="ft-key ft-key-danger" type="button" onClick={() => run("reset")}>
                Yes, reset
              </button>
            </div>
          </div>
        ) : null}

        {confirm === "reveal" ? (
          <div className="ft-slate" role="dialog" aria-labelledby="reveal-title">
            <h2 id="reveal-title" className="ft-title ft-title-sm">
              Reveal early?
            </h2>
            <p>The clock is still running and not everyone has answered.</p>
            <div className="ft-keys">
              <button className="ft-key" type="button" onClick={() => setConfirm(null)} autoFocus>
                Keep the clock
              </button>
              <button className="ft-key ft-key-go" type="button" onClick={() => run("reveal")}>
                Reveal now
              </button>
            </div>
          </div>
        ) : null}

        {confirm == null ? (
          <div className="ft-keys">
            <button className="ft-key ft-key-go" type="button" disabled={view.phase !== "lobby" || pending != null} onClick={() => run("start")}>
              {pending === "start" ? "Starting…" : "Start"}
            </button>
            <button
              className="ft-key ft-key-reveal"
              type="button"
              disabled={view.phase !== "question" || pending != null}
              onClick={requestReveal}
            >
              {pending === "reveal" ? "Revealing…" : "Reveal"}
            </button>
            <button
              className="ft-key"
              type="button"
              disabled={advance == null || pending != null}
              onClick={advance ? () => run(advance.action) : undefined}
            >
              {advance ? (pending === advance.action ? "Working…" : advance.label) : "Next"}
            </button>
          </div>
        ) : null}
        <div className="ft-secondary">
          {confirm == null ? (
            <button className="ft-quiet" type="button" disabled={pending != null} onClick={() => setConfirm("reset")}>
              Reset
            </button>
          ) : null}
          <button className="ft-textbtn" type="button" onClick={onLock}>
            Forget the host code
          </button>
        </div>
      </div>
      {showBoard ? (
      <aside className="ft-contestants">
        <h2 className="ft-board-title">Contestants</h2>
        <p className="ft-tally">{countLabel}</p>
        <ul className="ft-players">
          {view.players.map((player) => {
            const marked = view.phase === "wager" ? player.wager != null : player.answered;
            const bits: string[] = [];
            if (view.phase === "wager" && player.wager != null) {
              bits.push(`bet ${player.wager.toLocaleString("en-US")}`);
            }
            if (player.points != null && player.points !== 0) {
              bits.push(`${player.points > 0 ? "+" : "−"}${Math.abs(player.points).toLocaleString("en-US")}`);
            }
            return (
              <li key={player.name}>
                <span className={`ft-lamp${marked ? " is-on" : ""}`} aria-hidden="true" />
                <span className="ft-who">
                  <span className="ft-who-name">
                    {player.name}
                    <span className="ft-sr">{marked ? ", in" : ", waiting"}</span>
                  </span>
                  {bits.length > 0 ? <span className="ft-who-meta">{bits.join(" · ")}</span> : null}
                </span>
                <FlipReadout
                  value={player.score.toLocaleString("en-US")}
                  label={`${player.name} ${player.score.toLocaleString("en-US")}`}
                />
              </li>
            );
          })}
        </ul>
        {view.players.length === 0 ? <p className="ft-muted">Nobody has taken a seat.</p> : null}
      </aside>
      ) : null}
    </div>
  );
}

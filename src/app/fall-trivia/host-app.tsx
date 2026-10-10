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
import { PumpkinMark } from "./decorations";
import { Leaderboard, Options, Podium, Timer, useCountdown } from "./widgets";

export function HostApp({ hostCodeConfigured }: { hostCodeConfigured: boolean }) {
  const hydrated = useHydrated();
  const code = useHostCode();
  const { view, error, setError, apply } = useHostPoll(code, hydrated && hostCodeConfigured);

  if (!hostCodeConfigured) {
    return (
      <main className="ft-shell ft-shell-host">
        <section className="ft-stage">
          <p className="ft-kicker">Host booth</p>
          <h1 className="ft-title">The host code isn&apos;t configured yet</h1>
          <p className="ft-lede">
            Add TRIVIA_HOST_CODE in the project settings, then refresh this page. Host controls stay
            locked until then.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="ft-shell ft-shell-host">
      <section className="ft-stage">
        <header className="ft-top">
          <p className="ft-brand">
            <PumpkinMark />
            Fall Trivia
          </p>
          <p className="ft-score">Host</p>
        </header>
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
    </main>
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
      <p className="ft-kicker">Host booth</p>
      <h1 className="ft-title">Enter the host code</h1>
      <p className="ft-lede">
        This stays on your machine for the tab session. Players never see it. Screen-share this page
        when you want the room to see the board.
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
          Secret code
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
        <button className="ft-btn" type="submit" disabled={pending}>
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

  return (
    <div className="ft-host-grid">
      <div>
        {view.phase === "lobby" ? (
          <>
            <p className="ft-kicker">Lobby</p>
            <h1 className="ft-title">Waiting for the room</h1>
            <p className="ft-count">{countLabel}</p>
          </>
        ) : null}

        {view.phase === "wager" ? (
          <>
            <p className="ft-kicker">Question 10 · wager</p>
            <h1 className="ft-title">{view.question?.category}</h1>
            <p className="ft-lede">
              Players can see the category only. When the bets are in, show the question.
            </p>
            <p className="ft-count">{countLabel}</p>
          </>
        ) : null}

        {view.phase === "question" || view.phase === "reveal" ? (
          <>
            <div className="ft-row">
              <p className="ft-kicker">
                {view.question?.category} · Question {view.questionNumber} of {view.questionCount}
              </p>
              {view.phase === "question" && remaining != null ? (
                <Timer remainingMs={remaining} totalMs={view.durationMs} large />
              ) : null}
            </div>
            <h1 className="ft-prompt">{view.question?.prompt}</h1>
            <p className="ft-count">{countLabel}</p>
            {view.question?.options ? (
              <div style={{ marginTop: "0.9rem" }}>
                <Options
                  options={view.question.options}
                  picked={null}
                  correctIndex={view.reveal?.correctIndex ?? null}
                  disabled
                />
              </div>
            ) : null}
            {view.reveal ? (
              <div className="ft-result is-correct" style={{ marginTop: "0.9rem" }}>
                <p className="ft-kicker">Fun fact</p>
                <p className="ft-fact">{view.reveal.funFact}</p>
              </div>
            ) : null}
          </>
        ) : null}

        {view.leaderboard ? <Leaderboard title="Leaderboard" rows={view.leaderboard} /> : null}
        {view.podium ? (
          <>
            {view.reveal ? (
              <div className="ft-result is-correct">
                <p className="ft-kicker">The answer</p>
                <p className="ft-points">{view.question?.options?.[view.reveal.correctIndex]}</p>
                <p className="ft-fact">
                  <span>Fun fact. </span>
                  {view.reveal.funFact}
                </p>
              </div>
            ) : null}
            <Podium places={view.podium.places} everyone={view.podium.everyone} />
          </>
        ) : null}

        {confirm === "reset" ? (
          <div className="ft-dialog" role="dialog" aria-labelledby="reset-title">
            <h2 id="reset-title" className="ft-title ft-title-sm">
              Reset the game?
            </h2>
            <p>Scores go back to zero and everyone returns to the lobby. Players stay joined.</p>
            <div className="ft-actions">
              <button className="ft-btn ft-btn-secondary" type="button" onClick={() => setConfirm(null)} autoFocus>
                Keep playing
              </button>
              <button className="ft-btn ft-btn-danger" type="button" onClick={() => run("reset")}>
                Yes, reset
              </button>
            </div>
          </div>
        ) : null}

        {confirm === "reveal" ? (
          <div className="ft-dialog" role="dialog" aria-labelledby="reveal-title">
            <h2 id="reveal-title" className="ft-title ft-title-sm">
              Reveal early?
            </h2>
            <p>The timer is still running and not everyone has answered.</p>
            <div className="ft-actions">
              <button className="ft-btn ft-btn-secondary" type="button" onClick={() => setConfirm(null)} autoFocus>
                Keep the timer
              </button>
              <button className="ft-btn" type="button" onClick={() => run("reveal")}>
                Reveal now
              </button>
            </div>
          </div>
        ) : null}

        {confirm == null ? (
          <div className="ft-actions" style={{ marginTop: "1rem" }}>
            <button className="ft-btn" type="button" disabled={view.phase !== "lobby" || pending != null} onClick={() => run("start")}>
              {pending === "start" ? "Starting…" : "Start"}
            </button>
            <button
              className="ft-btn ft-btn-forest"
              type="button"
              disabled={view.phase !== "question" || pending != null}
              onClick={requestReveal}
            >
              {pending === "reveal" ? "Revealing…" : "Reveal"}
            </button>
            <button
              className="ft-btn ft-btn-secondary"
              type="button"
              disabled={advance == null || pending != null}
              onClick={advance ? () => run(advance.action) : undefined}
            >
              {advance ? (pending === advance.action ? "Working…" : advance.label) : "Next"}
            </button>
            <button className="ft-btn ft-btn-danger" type="button" disabled={pending != null} onClick={() => setConfirm("reset")}>
              Reset
            </button>
          </div>
        ) : null}
        <button className="ft-btn ft-btn-ghost" type="button" onClick={onLock}>
          Lock the booth
        </button>
      </div>
      <aside>
        <p className="ft-kicker">Players</p>
        <p className="ft-lede">{countLabel}</p>
        <ul className="ft-players">
          {view.players.map((player) => {
            const marked = view.phase === "wager" ? player.wager != null : player.answered;
            return (
              <li key={player.name}>
                <span>
                  <span className={`ft-dot${marked ? " is-on" : ""}`} />
                  {player.name}
                  {view.phase === "wager" && player.wager != null
                    ? ` · bet ${player.wager.toLocaleString("en-US")}`
                    : ""}
                  {player.points != null && player.points !== 0
                    ? ` · ${player.points > 0 ? "+" : "−"}${Math.abs(player.points).toLocaleString("en-US")}`
                    : ""}
                </span>
                <span>{player.score.toLocaleString("en-US")}</span>
              </li>
            );
          })}
        </ul>
        {view.players.length === 0 ? <p className="ft-muted">Nobody has joined yet.</p> : null}
      </aside>
    </div>
  );
}

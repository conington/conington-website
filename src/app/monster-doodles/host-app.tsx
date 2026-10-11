"use client";

import { useCallback, useEffect, useState } from "react";

import { POLL_MS } from "@/lib/monster-doodles/constants";
import type { HostActionName, HostView } from "@/lib/monster-doodles/view-types";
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
import { Gallery, Podium, Prompt, Timer, Winners, useCountdown } from "./widgets";

export function HostApp({ hostCodeConfigured }: { hostCodeConfigured: boolean }) {
  const hydrated = useHydrated();
  const code = useHostCode();
  const { view, error, setError, apply } = useHostPoll(code, hydrated && hostCodeConfigured);

  if (!hostCodeConfigured) {
    return (
      <main className="md-shell md-shell-host">
        <section className="md-stage">
          <p className="md-kicker">Host booth</p>
          <h1 className="md-title">The host code isn&apos;t configured yet</h1>
          <p className="md-lede">
            Add DOODLE_HOST_CODE in the project settings, then refresh this page. Host controls stay locked until
            then.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="md-shell md-shell-host">
      <section className="md-stage">
        <header className="md-top">
          <p className="md-brand">
            <PumpkinMark />
            Monster Doodles
          </p>
          <p className="md-score">Host</p>
        </header>
        {error ? (
          <p className="md-error" role="alert">
            {error}
          </p>
        ) : null}
        {!hydrated || (code && !view && !error) ? <p className="md-lede">Opening the booth…</p> : null}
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
    const headers = { "x-doodle-host-code": code };
    const pull = async () => {
      try {
        const next = await getJson<HostView>("/api/monster-doodles/host", headers);
        if (!cancelled) apply(next);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof RequestError && err.status === 401) clearStoredHostCode();
        setError(err instanceof Error ? err.message : "Having trouble reaching the game. Retrying…");
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void pull(), POLL_MS);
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
      <p className="md-kicker">Host booth</p>
      <h1 className="md-title">Enter the host code</h1>
      <p className="md-lede">
        This stays on your machine for the tab session. Players never see it. Screen-share this page when you want the
        room to see the board.
      </p>
      <form
        className="md-form"
        onSubmit={(event) => {
          event.preventDefault();
          const nextCode = draft.trim();
          if (!nextCode) return;
          setPending(true);
          onError(null);
          void getJson<HostView>("/api/monster-doodles/host", { "x-doodle-host-code": nextCode })
            .then((nextView) => onUnlocked(nextCode, nextView))
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "That code didn't work.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="md-label" htmlFor="host-code">
          Secret code
          <input
            id="host-code"
            className="md-input"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required
          />
        </label>
        <button className="md-btn" type="submit" disabled={pending}>
          {pending ? "Checking…" : "Open the booth"}
        </button>
      </form>
    </>
  );
}

function nextEnabled(phase: HostView["phase"]): boolean {
  return phase === "drawing" || phase === "voting" || phase === "results";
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
  const [confirmReset, setConfirmReset] = useState(false);
  const headers = { "x-doodle-host-code": code };

  function run(action: HostActionName) {
    setPending(action);
    setConfirmReset(false);
    onError(null);
    void postJson<{ view: HostView }>("/api/monster-doodles/host", { action }, headers)
      .then((result) => onView(result.view))
      .catch((err: unknown) => {
        onError(err instanceof Error ? err.message : "That didn't work.");
      })
      .finally(() => setPending(null));
  }

  const progress =
    view.phase === "drawing"
      ? `${view.drawingCount} of ${view.playerCount} doodles in`
      : view.phase === "voting"
        ? `${view.voteCount} of ${view.playerCount} votes in`
        : view.phase === "lobby"
          ? `${view.playerCount} joined`
          : `${view.playerCount} players`;

  return (
    <div className="md-host-grid">
      <div>
        <Prompt prompt={view.prompt} kicker={kickerFor(view.phase)} />
        <div className="md-row">
          <p className="md-count">{progress}</p>
          {view.phase === "drawing" && remaining != null ? (
            <Timer remainingMs={remaining} totalMs={view.durationMs} large />
          ) : null}
        </div>
        {view.spectatorCount > 0 ? (
          <p className="md-muted">
            {view.spectatorCount} {view.spectatorCount === 1 ? "person is" : "people are"} watching for the next game.
          </p>
        ) : null}
        {view.phase === "lobby" ? (
          <p className="md-lede">Start when the room is ready. Anyone who joins after that watches this round.</p>
        ) : null}
        {view.phase === "voting" ? (
          <p className="md-lede">Names stay off the doodles until you reveal the winner. A missing vote doesn&apos;t hold the room.</p>
        ) : null}
        {view.winners ? <Winners winners={view.winners} /> : null}
        {view.gallery ? <Gallery cards={view.gallery} canVote={false} pendingId={null} /> : null}
        {view.podium ? <Podium places={view.podium.places} everyone={view.podium.everyone} /> : null}

        {confirmReset ? (
          <div className="md-dialog" role="dialog" aria-labelledby="reset-title">
            <h2 id="reset-title" className="md-title md-title-sm">
              Reset the game?
            </h2>
            <p>
              This clears every drawing, vote, score, and player so a fresh game can start. Anyone still on the page
              takes a seat in the next round.
            </p>
            <div className="md-actions">
              <button className="md-btn md-btn-secondary" type="button" onClick={() => setConfirmReset(false)} autoFocus>
                Keep playing
              </button>
              <button className="md-btn md-btn-danger" type="button" onClick={() => run("reset")}>
                Yes, reset
              </button>
            </div>
          </div>
        ) : (
          <div className="md-actions">
            <button className="md-btn" type="button" disabled={view.phase !== "lobby" || pending != null} onClick={() => run("start")}>
              {pending === "start" ? "Starting…" : "Start"}
            </button>
            <button
              className="md-btn md-btn-forest"
              type="button"
              disabled={!nextEnabled(view.phase) || pending != null}
              onClick={() => run("next")}
            >
              {pending === "next" ? "Working…" : "Next"}
            </button>
            <button
              className="md-btn md-btn-secondary"
              type="button"
              disabled={view.phase !== "voting" || pending != null}
              onClick={() => run("reveal")}
            >
              {pending === "reveal" ? "Revealing…" : "Reveal"}
            </button>
            <button className="md-btn md-btn-danger" type="button" disabled={pending != null} onClick={() => setConfirmReset(true)}>
              Reset
            </button>
          </div>
        )}
        <button className="md-btn md-btn-ghost" type="button" onClick={onLock}>
          Lock the booth
        </button>
      </div>
      <aside>
        <p className="md-kicker">Room</p>
        <p className="md-lede">{progress}</p>
        <ul className="md-players">
          {view.players.map((player) => {
            const marked = view.phase === "voting" || view.phase === "results" || view.phase === "podium" ? player.voted : player.submitted;
            return (
              <li key={player.name}>
                <span>
                  <span className={`md-dot${marked && !player.spectator ? " is-on" : ""}`} />
                  {player.name}
                  {player.spectator ? " · next game" : ""}
                  {view.phase === "results" || view.phase === "podium" ? ` · ${player.score}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
        {view.players.length === 0 ? <p className="md-muted">Nobody has joined yet.</p> : null}
      </aside>
    </div>
  );
}

function kickerFor(phase: HostView["phase"]): string {
  if (phase === "lobby") return "Lobby";
  if (phase === "drawing") return "Drawing round";
  if (phase === "voting") return "Voting";
  if (phase === "results") return "Results";
  return "Podium";
}

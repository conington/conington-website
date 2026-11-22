"use client";

import { useCallback, useEffect, useState } from "react";

import { POLL_MS } from "@/lib/winter-doodles/constants";
import type { HostActionName, HostView } from "@/lib/winter-doodles/view-types";
import {
  RequestError,
  clearStoredHostCode,
  getJson,
  postJson,
  useHostCode,
  useHydrated,
  writeStoredHostCode,
} from "./client";
import { DoodleMark } from "./decorations";
import { Gallery, Podium, Prompt, Timer, Winners, pagesBesidesWinners, useCountdown } from "./widgets";

export function HostApp({ hostCodeConfigured }: { hostCodeConfigured: boolean }) {
  const hydrated = useHydrated();
  const code = useHostCode();
  const { view, error, setError, apply } = useHostPoll(code, hydrated && hostCodeConfigured);

  if (!hostCodeConfigured) {
    return (
      <main className="wd-shell">
        <article className="wd-sheet" data-surface="book">
          <p className="wd-kicker">Host</p>
          <h1 className="wd-title">The host code isn&apos;t set</h1>
          <p className="wd-lede">
            Add WINTER_GAMES_HOST_CODE in the project settings, then refresh this page. The desk stays locked until then.
          </p>
        </article>
      </main>
    );
  }

  return (
    <main className="wd-shell wd-shell-host">
      <header className="wd-mast">
        <p className="wd-brand">
          <DoodleMark />
          Holiday Doodles
        </p>
        <p className="wd-stamp">Host</p>
      </header>
      {error ? (
        <p className="wd-error" role="alert">
          {error}
        </p>
      ) : null}
      {!hydrated || (code && !view && !error) ? <p className="wd-wait">Opening the host desk…</p> : null}
      {hydrated && !code ? (
        <article className="wd-sheet" data-surface="book">
          <HostGate
            onUnlocked={(nextCode, nextView) => {
              writeStoredHostCode(nextCode);
              apply(nextView);
            }}
            onError={setError}
          />
        </article>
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
    const headers = { "x-winter-games-host-code": code };
    const pull = async () => {
      try {
        const next = await getJson<HostView>("/api/winter-doodles/host", headers);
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
      <p className="wd-kicker">Host code</p>
      <h1 className="wd-title">Open the host desk</h1>
      <p className="wd-lede">
        This stays in the tab. Players never see it. Share the screen when the room should see the drawings.
      </p>
      <form
        className="wd-form"
        onSubmit={(event) => {
          event.preventDefault();
          const nextCode = draft.trim();
          if (!nextCode) return;
          setPending(true);
          onError(null);
          void getJson<HostView>("/api/winter-doodles/host", { "x-winter-games-host-code": nextCode })
            .then((nextView) => onUnlocked(nextCode, nextView))
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "That code didn't work.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="wd-label" htmlFor="host-code">
          Key
          <input
            id="host-code"
            className="wd-input"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required
          />
        </label>
        <button className="wd-btn" type="submit" disabled={pending}>
          {pending ? "Checking…" : "Unlock"}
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
  const headers = { "x-winter-games-host-code": code };

  function run(action: HostActionName) {
    setPending(action);
    setConfirmReset(false);
    onError(null);
    void postJson<{ view: HostView }>("/api/winter-doodles/host", { action }, headers)
      .then((result) => onView(result.view))
      .catch((err: unknown) => {
        onError(err instanceof Error ? err.message : "That didn't work.");
      })
      .finally(() => setPending(null));
  }

  const progress =
    view.phase === "drawing"
      ? `${view.drawingCount} of ${view.playerCount} pages in`
      : view.phase === "voting"
        ? `${view.voteCount} of ${view.playerCount} votes in`
        : view.phase === "lobby"
          ? `${view.playerCount} joined`
          : `${view.playerCount} at the desk`;

  const sheet =
    view.phase === "voting" || view.phase === "results" ? "wall" : view.phase === "podium" ? "board" : "book";

  const scoring = view.phase === "podium" && view.podium != null;

  return (
    <div className={scoring ? "wd-host-stage" : "wd-host-grid"}>
      <div>
        <div className="wd-sheet" data-surface={sheet}>
        <Prompt prompt={view.prompt} kicker={kickerFor(view.phase)} />
        <div className="wd-row">
          <p className="wd-count">{progress}</p>
          {view.phase === "drawing" && remaining != null ? (
            <Timer remainingMs={remaining} totalMs={view.durationMs} large />
          ) : null}
        </div>
        {view.spectatorCount > 0 ? (
          <p className="wd-muted">
            {view.spectatorCount} {view.spectatorCount === 1 ? "person is" : "people are"} waiting for the next page.
          </p>
        ) : null}
        {view.phase === "lobby" ? (
          <p className="wd-lede">Start the clock when everyone is in. Anyone who joins after that watches this round.</p>
        ) : null}
        {view.phase === "voting" ? (
          <p className="wd-lede">Names stay off the pages until you pin the winner. A missing ribbon doesn&apos;t hold the room.</p>
        ) : null}
        {scoring && view.podium ? (
          <div className="wd-reveal">
            {view.winners ? <Winners winners={view.winners} /> : null}
            {view.winners && view.winners.length === 0 ? null : (
              <Podium places={view.podium.places} everyone={view.podium.everyone} />
            )}
          </div>
        ) : (
          <>
            {view.winners ? <Winners winners={view.winners} /> : null}
            {pagesBesidesWinners(view.gallery, view.winners).length > 0 ? (
              <Gallery cards={pagesBesidesWinners(view.gallery, view.winners)} canVote={false} pendingId={null} />
            ) : null}
          </>
        )}
        </div>

        <div className="wd-tray">
        {confirmReset ? (
          <div className="wd-dialog" role="dialog" aria-labelledby="reset-title">
            <h2 id="reset-title" className="wd-title wd-title-sm">
              Reset the game for everyone?
            </h2>
            <p>
              This clears every drawing, vote, score, and name. Anyone still on the page joins again on their own.
            </p>
            <div className="wd-actions">
              <button className="wd-btn wd-btn-secondary" type="button" onClick={() => setConfirmReset(false)} autoFocus>
                Keep playing
              </button>
              <button className="wd-btn" type="button" onClick={() => run("reset")}>
                Reset the game
              </button>
            </div>
          </div>
        ) : (
          <div className="wd-actions">
            <button className="wd-btn" type="button" disabled={view.phase !== "lobby" || pending != null} onClick={() => run("start")}>
              {pending === "start" ? "Starting…" : "Start"}
            </button>
            <button
              className="wd-btn wd-btn-forest"
              type="button"
              disabled={!nextEnabled(view.phase) || pending != null}
              onClick={() => run("next")}
            >
              {pending === "next" ? "Working…" : "Next"}
            </button>
            <button
              className="wd-btn wd-btn-secondary"
              type="button"
              disabled={view.phase !== "voting" || pending != null}
              onClick={() => run("reveal")}
            >
              {pending === "reveal" ? "Revealing…" : "Reveal"}
            </button>
            <button
              className="wd-btn wd-btn-forest"
              type="button"
              disabled={(view.phase !== "results" && view.phase !== "podium") || pending != null}
              onClick={() => run("again")}
            >
              {pending === "again" ? "Working…" : "New prompt, same players"}
            </button>
            <button className="wd-btn wd-btn-quiet" type="button" disabled={pending != null} onClick={() => setConfirmReset(true)}>
              Reset
            </button>
          </div>
        )}
        <button className="wd-btn wd-btn-ghost" type="button" onClick={onLock}>
          Forget the host code
        </button>
        </div>
      </div>
      {scoring ? null : (
      <aside>
        <p className="wd-kicker">Players</p>
        <ul className="wd-players">
          {view.players.map((player) => {
            const marked = view.phase === "voting" || view.phase === "results" ? player.voted : player.submitted;
            return (
              <li key={player.name}>
                <span>
                  <span className={`wd-dot${marked && !player.spectator ? " is-on" : ""}`} />
                  {player.name}
                  {player.spectator ? " · next page" : ""}
                </span>
              </li>
            );
          })}
        </ul>
        {view.players.length === 0 ? <p className="wd-muted">Nobody has joined yet.</p> : null}
      </aside>
      )}
    </div>
  );
}

function kickerFor(phase: HostView["phase"]): string {
  if (phase === "lobby") return "Waiting room";
  if (phase === "drawing") return "Draw this";
  if (phase === "voting") return "Pick a favorite";
  if (phase === "results") return "Top doodle";
  return "Scores";
}

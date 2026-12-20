"use client";

import { useCallback, useEffect, useState } from "react";

import { POLL_MS } from "@/lib/winter-doodles/constants";
import type { HostActionName, HostView } from "@/lib/winter-doodles/view-types";
import { getJson, postJson, useHydrated } from "./client";
import { DoodleMark } from "./decorations";
import { Gallery, Podium, Prompt, Timer, Winners, pagesBesidesWinners, useCountdown } from "./widgets";
import { winterHostHeaders } from "../host-code";

export function HostApp() {
  const hydrated = useHydrated();
  const { view, error, setError, apply } = useHostPoll(hydrated);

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
      {!hydrated || (!view && !error) ? <p className="wd-wait">Opening the host desk…</p> : null}
      {view ? (
        <HostBoard
          view={view}
          onError={setError}
          onView={apply}
        />
      ) : null}
    </main>
  );
}

function useHostPoll(enabled: boolean) {
  const [view, setView] = useState<HostView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((next: HostView) => {
    setView((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    const pull = async () => {
      try {
        const next = await getJson<HostView>("/api/winter-doodles/host", winterHostHeaders());
        if (!cancelled) apply(next);
      } catch (err) {
        if (cancelled) return;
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
  }, [enabled, apply]);

  return { view, error, setError, apply };
}

function nextEnabled(phase: HostView["phase"]): boolean {
  return phase === "drawing" || phase === "voting" || phase === "results";
}

function HostBoard({
  view,
  onError,
  onView,
}: {
  view: HostView;
  onError: (message: string | null) => void;
  onView: (view: HostView) => void;
}) {
  const remaining = useCountdown(view);
  const [pending, setPending] = useState<HostActionName | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  function run(action: HostActionName) {
    setPending(action);
    setConfirmReset(false);
    onError(null);
    void postJson<{ view: HostView }>("/api/winter-doodles/host", { action }, winterHostHeaders())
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

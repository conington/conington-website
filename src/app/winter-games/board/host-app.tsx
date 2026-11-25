"use client";

import { useState, useSyncExternalStore } from "react";

import { GIFTS_TO_FINISH, RULES } from "@/lib/winter-board/board";
import type { BoardView } from "@/lib/winter-board/logic";
import { BoardSvg } from "./board-svg";
import { ElfOverlay, useElfPhase } from "./elf";
import { postJson, useHydrated } from "./client";
import { HostEvent } from "./last-event";
import { BigClock, FinalLine, RiskMeter, TurnTimer, WinStats } from "./meters";
import { TreePiece } from "./tree-piece";
import { useBoard } from "./use-board";

function readJoinLink(): string {
  return `${window.location.host}/winter-games/play`;
}

function useJoinLink(): string {
  return useSyncExternalStore(
    () => () => {},
    readJoinLink,
    () => "conington.org/winter-games/play",
  );
}

/** Narrow screens stack the board above the side panel and draw it small. */
const NARROW = "(max-width: 700px)";

function useNarrow(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(NARROW);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

type HostBody =
  | { action: "roll" | "stop" | "skip" | "restart" | "clear" }
  | { action: "choose"; route: "icy" | "cozy" }
  | { action: "steal"; victimId: string }
  | { action: "clock"; minutes: number }
  | { action: "remove"; playerId: string };

/** How long a big pop-up stays up on the shared screen. */
const POPUP_MS = 5000;
const REVEAL_MS = 7000;

type Popup = { key: string; tone: "bust" | "steal" | "win" | "bump" | "reveal" | "quiz" | "final"; title: string; lines: string[] };

/** Big pop-ups for the shared screen, worked out from the latest event and the server clock. */
function popupsFor(view: BoardView): Popup[] {
  const out: Popup[] = [];
  const last = view.last;
  if (view.finalAt && view.phase === "playing" && view.now - view.finalAt < POPUP_MS) {
    out.push({ key: `f${view.finalAt}`, tone: "final", title: "Final round!", lines: ["Time's up. Everyone gets one last turn."] });
  }
  if (last && view.now - last.at < POPUP_MS) {
    if (last.kind === "bust") {
      out.push({
        key: `e${last.seq}`,
        tone: "bust",
        title: last.total ? `Snowed in with ${last.total}!` : "Snowed in!",
        lines: [`${last.name} rolled a 1${last.total ? ` and loses ${last.total}` : ""}.`],
      });
    } else if (last.kind === "steal" && last.victim) {
      out.push({ key: `e${last.seq}`, tone: "steal", title: `${last.name}'s Grinch stole a gift from ${last.victim.name}!`, lines: [] });
    } else if (last.kind === "win") {
      out.push(
        view.endReason === "gifts"
          ? { key: `e${last.seq}`, tone: "win", title: `Time's up! ${last.name} wins!`, lines: [view.endNote ?? ""] }
          : { key: `e${last.seq}`, tone: "win", title: `${last.name} made it to the North Pole!`, lines: ["Hooray! Merry Christmas!"] },
      );
    }
    if (last.bumped.length > 0) {
      out.push({
        key: `b${last.seq}`,
        tone: "bump",
        title: `${last.name} bumped ${last.bumped.map((b) => b.name).join(" and ")} back 3!`,
        lines: [],
      });
    }
  }
  const quiz = view.quiz;
  if (quiz && view.now < quiz.endsAt) {
    const left = Math.max(0, Math.ceil((quiz.endsAt - view.now) / 1000));
    out.push({
      key: `q${quiz.id}`,
      tone: "quiz",
      title: quiz.q,
      lines: [`Pick the punchline on your screen. ${left}s left, ${quiz.answered.length} of ${view.players.length} picked.`],
    });
  }
  const reveal = view.reveal;
  if (reveal && view.now - reveal.at < REVEAL_MS) {
    const names = reveal.winners.map((w) => w.name);
    out.push({
      key: `r${reveal.id}`,
      tone: "reveal",
      title: reveal.a,
      lines: [reveal.q, names.length ? `Got it: ${names.join(", ")}. Up 1 square!` : "Nobody got it!"],
    });
  }
  return out;
}

function Popups({ view }: { view: BoardView }) {
  const [closed, setClosed] = useState<string[]>([]);
  const shown = popupsFor(view).filter((popup) => !closed.includes(popup.key));
  if (shown.length === 0) return null;
  return (
    <div className="wb-popups" aria-live="assertive">
      {shown.map((popup) => (
        <button
          key={popup.key}
          type="button"
          className={`wb-popup wb-popup-${popup.tone}`}
          onClick={() => setClosed((list) => [...list.slice(-20), popup.key])}
          title="Click to close"
        >
          {popup.tone === "reveal" ? <span className="wb-popup-q">{popup.lines[0]}</span> : null}
          <span className="wb-popup-title">{popup.title}</span>
          {(popup.tone === "reveal" ? popup.lines.slice(1) : popup.lines).map((line) => (
            <span key={line} className="wb-popup-line">
              {line}
            </span>
          ))}
        </button>
      ))}
    </div>
  );
}

export function BoardHostApp() {
  const hydrated = useHydrated();
  const { view, error, setError, apply } = useBoard(null, hydrated);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const joinLink = useJoinLink();
  const narrow = useNarrow();
  const elf = useElfPhase(view);
  const elfOn = Boolean(view?.elf);

  function act(body: HostBody) {
    if (busy) return;
    setBusy(true);
    setError(null);
    void postJson<BoardView>("/api/winter-board/host", { ...body, step: view?.step })
      .then((next) => {
        apply(next);
        setConfirm(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "That didn't work."))
      .finally(() => setBusy(false));
  }

  const current = view?.players.find((p) => p.id === view.turnId) ?? null;
  const forkPlayer = view?.pending ? view.players.find((p) => p.id === view.pending?.playerId) : null;
  const grinchPlayer = view?.grinch ? view.players.find((p) => p.id === view.grinch?.playerId) : null;
  const quiz = view?.quiz && view.now < view.quiz.endsAt ? view.quiz : null;
  const winner = view?.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;

  return (
    <main className="wb-host">
      <header className="wb-topbar">
        <h1 className="wb-title">Race to the North Pole</h1>
        <p className="wb-joinline">
          <span>Join at</span> <strong>{joinLink}</strong>
        </p>
        {view ? <BigClock view={view} busy={busy} onMinutes={(minutes) => act({ action: "clock", minutes })} /> : null}
      </header>
      <section className="wb-stage" aria-label="Board">
        {view ? <BoardSvg view={view} bigTags={narrow} elf={elf} /> : <p className="wb-wait">Loading the board…</p>}
        {view && !elf ? <Popups view={view} /> : null}
        <ElfOverlay phase={elf} />
      </section>
      <aside className={`wb-side${view && (view.last || view.clock.endsAt != null) ? " is-live" : ""}`}>
        {error ? (
          <p className="wb-error" role="alert">
            {error}
          </p>
        ) : null}
        {view ? (
          <>
            <FinalLine view={view} />
            <div className="wb-now">
              {winner ? (
                <>
                  <p className="wb-now-line">
                    <TreePiece treeId={winner.tree} size={44} /> {winner.name} wins!
                  </p>
                  <WinStats view={view} />
                </>
              ) : grinchPlayer && view.grinch ? (
                <>
                  <p className="wb-now-line">
                    <TreePiece treeId={grinchPlayer.tree} size={44} /> {grinchPlayer.name}&apos;s Grinch is picking
                  </p>
                  <p className="wb-hostnote">
                    Pick for them, or wait {Math.max(0, Math.ceil((view.grinch.deadline - view.now) / 1000))}s and the Grinch grabs from whoever has the most.
                  </p>
                  <div className="wb-steal-grid">
                    {view.grinch.targets.map((t) => (
                      <button key={t.id} className="wb-mini wb-mini-grinch" type="button" disabled={busy || elfOn} onClick={() => act({ action: "steal", victimId: t.id })}>
                        Steal from {t.name}
                      </button>
                    ))}
                    <button className="wb-mini" type="button" disabled={busy || elfOn} onClick={() => act({ action: "skip" })}>
                      Skip turn
                    </button>
                  </div>
                </>
              ) : forkPlayer ? (
                <>
                  <p className="wb-now-line">
                    <TreePiece treeId={forkPlayer.tree} size={44} /> {forkPlayer.name} is at a fork
                  </p>
                  <TurnTimer view={view} />
                  <div className="wb-row">
                    <button className="wb-btn wb-btn-icy" type="button" disabled={busy || elfOn} onClick={() => act({ action: "choose", route: "icy" })}>
                      Pick icy for them
                    </button>
                    <button className="wb-btn wb-btn-cozy" type="button" disabled={busy || elfOn} onClick={() => act({ action: "choose", route: "cozy" })}>
                      Pick cozy for them
                    </button>
                  </div>
                </>
              ) : current ? (
                <>
                  <p className="wb-now-line">
                    <TreePiece treeId={current.tree} size={44} /> {current.name}&apos;s turn
                  </p>
                  <TurnTimer view={view} />
                  {view.turnTotal > 0 ? <RiskMeter total={view.turnTotal} rolls={view.turnRolls} label="Turn total" small /> : null}
                  <div className="wb-row">
                    <button className="wb-btn" type="button" disabled={busy || elfOn} onClick={() => act({ action: "roll" })}>
                      {view.turnTotal > 0 ? `Roll again for ${current.name}` : `Roll for ${current.name}`}
                    </button>
                    {view.turnTotal > 0 ? (
                      <button className="wb-btn wb-btn-cozy" type="button" disabled={busy || elfOn} onClick={() => act({ action: "stop" })}>
                        Stop, move {view.turnTotal}
                      </button>
                    ) : null}
                    <button className="wb-btn wb-btn-quiet" type="button" disabled={busy || elfOn} onClick={() => act({ action: "skip" })}>
                      Skip turn
                    </button>
                  </div>
                </>
              ) : (
                <p className="wb-now-line">Waiting for players to join…</p>
              )}
            </div>
            {quiz ? (
              <p className="wb-hostnote wb-quizline">
                Punchline guess: {quiz.answered.length} of {view.players.length} picked, {Math.max(0, Math.ceil((quiz.endsAt - view.now) / 1000))}s left
              </p>
            ) : null}
            <HostEvent last={view.last} />
            <ul className="wb-roster wb-roster-grid" aria-label="Players">
              {view.players.map((player) => (
                <li key={player.id} className={player.id === view.turnId ? "is-current" : undefined}>
                  {confirm === player.id ? (
                    <span className="wb-confirm">
                      Remove {player.name}?
                      <button type="button" className="wb-mini wb-mini-warn" disabled={busy} onClick={() => act({ action: "remove", playerId: player.id })}>
                        Yes
                      </button>
                      <button type="button" className="wb-mini" onClick={() => setConfirm(null)}>
                        No
                      </button>
                    </span>
                  ) : (
                    <>
                      <TreePiece treeId={player.tree} size={22} />
                      <span className="wb-roster-name">{player.name}</span>
                      <span className="wb-roster-gifts" title={`${Math.min(player.gifts, GIFTS_TO_FINISH)} of ${GIFTS_TO_FINISH} gifts`}>
                        {Math.min(player.gifts, GIFTS_TO_FINISH)}/{GIFTS_TO_FINISH}
                      </span>
                      <button type="button" className="wb-x" aria-label={`Remove ${player.name}`} title={`Remove ${player.name}`} onClick={() => setConfirm(player.id)}>
                        ×
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <div className="wb-row wb-endrow">
              {confirm === "restart" || confirm === "clear" ? (
                <span className="wb-confirm">
                  {confirm === "restart" ? "Everyone back to Start?" : "Remove everyone and clear the board?"}
                  <button type="button" className="wb-mini wb-mini-warn" disabled={busy} onClick={() => act({ action: confirm })}>
                    Yes
                  </button>
                  <button type="button" className="wb-mini" onClick={() => setConfirm(null)}>
                    No
                  </button>
                </span>
              ) : (
                <>
                  <button type="button" className="wb-mini" onClick={() => setConfirm("restart")}>
                    Play again
                  </button>
                  <button type="button" className="wb-mini" onClick={() => setConfirm("clear")}>
                    Clear board
                  </button>
                </>
              )}
            </div>
          </>
        ) : null}
      </aside>
      <ol className="wb-rules wb-rules-strip" aria-label="How to play">
        {RULES.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ol>
    </main>
  );
}

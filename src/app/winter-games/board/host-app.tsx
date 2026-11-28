"use client";

import { type ReactNode, useState, useSyncExternalStore } from "react";

import { RULE_LINE } from "@/lib/winter-board/board";
import type { BoardView } from "@/lib/winter-board/logic";
import { postJson, useHydrated } from "./client";
import { elfPhase } from "./elf";
import { Reveal, ThrowBanner } from "./reveal";
import { Coal, Hazard, Present, TrackSvg } from "./track";
import { Leaders, RaceBanner, StartCountdown } from "./host-overlays";
import { setMuted, unlockSound, useHostSounds, useMuted } from "./host-sound";
import { useLowFx } from "./low-fx";
import { useBoard } from "./use-board";
import { useServerNow } from "./use-now";

/** The join address comes from the page's own host: conington.org on the live site, the preview's address on a preview. */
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

type HostBody = { action: "start" | "go" | "restart" | "clear" } | { action: "remove"; playerId: string };

/** The big screen: the whole track with every sleigh, the round timer and one rules line. */
export function BoardHostApp() {
  const hydrated = useHydrated();
  const { view, error, setError, apply } = useBoard(null, hydrated, true);
  const now = useServerNow(view);
  const joinLink = useJoinLink();
  const [busy, setBusy] = useState(false);
  const lowFx = useLowFx();
  const muted = useMuted();
  useHostSounds(view, now);

  const act = (body: HostBody) => {
    if (busy) return;
    // Browsers only allow sound after a click: Start (or Go now) is that click.
    if (body.action === "start" || body.action === "go" || body.action === "restart") unlockSound();
    setBusy(true);
    setError(null);
    void postJson<BoardView>("/api/winter-board/host", body)
      .then(apply)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "That didn't work. Try again."))
      .finally(() => setBusy(false));
  };

  if (!view) {
    return (
      <main className="wb-host">
        <p className="wb-wait">{error ?? "Loading the race…"}</p>
      </main>
    );
  }

  const elf = elfPhase(view, now);
  const winner = view.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;

  return (
    <main className={`wb-host${lowFx ? " wb-lowfx" : ""}`} data-lowfx={lowFx ? "1" : "0"}>
      <header className="wb-hostbar">
        <h1 className="wb-title">Sleigh Kart</h1>
        <Status view={view} now={now} winnerName={winner?.name ?? null} />
        <p className="wb-joinline">
          <span>Join at </span>
          <strong>
            <span className="wb-joinhost">{joinLink.split("/")[0]}</span>
            <wbr />
            <span className="wb-nowrap">/{joinLink.split("/").slice(1).join("/")}</span>
          </strong>
          <CopyLink link={joinLink} />
        </p>
        <button
          type="button"
          className={`wb-mute-btn${muted ? " is-muted" : ""}`}
          aria-pressed={!muted}
          onClick={() => {
            unlockSound();
            setMuted(!muted);
          }}
        >
          {muted ? "Sound off" : "Sound on"}
        </button>
      </header>
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="wb-stage">
        <TrackSvg view={view} now={now} spotlightId={elf?.spotlightId ?? null} className="wb-track-host" />
        <Leaders view={view} />
        <RaceBanner view={view} now={now} />
        <StartCountdown view={view} now={now} />
        <Reveal view={view} now={now} elf={elf} />
        <ThrowBanner view={view} now={now} />
        {view.phase === "lobby" ? <Lobby view={view} busy={busy} onStart={() => act({ action: "start" })} onReset={() => act({ action: "clear" })} /> : null}
      </div>
      <div className="wb-ruleline">
        <p>{RULE_LINE}</p>
        <ul className="wb-legend" aria-label="What's on the road">
          <li><LegendIcon><Hazard kind="ice" x={0} y={0} /></LegendIcon>Ice</li>
          <li><LegendIcon><Hazard kind="drift" x={0} y={0} /></LegendIcon>Snowdrift</li>
          <li><LegendIcon><Present x={0} y={0} /></LegendIcon>Present</li>
          <li><LegendIcon><Coal x={0} y={0} /></LegendIcon>Coal</li>
        </ul>
      </div>
      <HostTools view={view} busy={busy} act={act} />
    </main>
  );
}

function Status({ view, now, winnerName }: { view: BoardView; now: number; winnerName: string | null }) {
  if (view.phase === "lobby") {
    return <p className="wb-status">{view.players.length === 1 ? "1 racer" : `${view.players.length} racers`} at the start line</p>;
  }
  if (view.phase === "won") return <p className="wb-status is-won">{winnerName ? `${winnerName} wins!` : "Race over!"}</p>;
  const left = view.phase === "pick" && view.roundEndsAt ? Math.max(0, Math.ceil((view.roundEndsAt - now) / 1000)) : null;
  // Idle sleighs (no click for 2 rounds) hold, and the round doesn't wait for them.
  const here = view.players.filter((p) => !p.idle || p.picked);
  const picked = here.filter((p) => p.picked).length;
  return (
    <p className={`wb-status${view.finalLap ? " is-final" : ""}`}>
      <span className="wb-round">{view.finalLap ? "FINAL LAP" : `Round ${view.round}`}</span>
      {left != null ? (
        <>
          <span className={`wb-timer${left <= 5 ? " is-low" : ""}`} aria-label={`${left} seconds left`}>
            {left}
          </span>
          <span className="wb-picked">
            {picked} of {here.length} locked in
          </span>
        </>
      ) : (
        <span className="wb-picked">Go!</span>
      )}
    </p>
  );
}

function Lobby({ view, busy, onStart, onReset }: { view: BoardView; busy: boolean; onStart: () => void; onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="wb-lobby">
      <p className="wb-lobby-title">Racers, grab your sleighs!</p>
      {view.players.length ? (
        <ul className="wb-lobby-names">
          {view.players.map((p) => (
            <li key={p.id}>{p.name}</li>
          ))}
        </ul>
      ) : (
        <p className="wb-lobby-line">Nobody yet. Share the join link.</p>
      )}
      <div className="wb-lobby-actions">
        <button type="button" className="wb-btn wb-btn-go" disabled={busy || view.players.length === 0} onClick={onStart}>
          Start the race
        </button>
        {confirming ? (
          <span className="wb-confirm wb-reset-confirm">
            Remove everyone?
            <button
              type="button"
              className="wb-mini wb-mini-warn"
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                onReset();
              }}
            >
              Yes, reset
            </button>
            <button type="button" className="wb-mini" onClick={() => setConfirming(false)}>
              No
            </button>
          </span>
        ) : (
          <button type="button" className="wb-mini wb-reset-btn" disabled={busy || view.players.length === 0} onClick={() => setConfirming(true)}>
            Reset room
          </button>
        )}
      </div>
    </div>
  );
}

/** Small and out of the way: end a round early, remove someone, start over. */
function HostTools({ view, busy, act }: { view: BoardView; busy: boolean; act: (body: HostBody) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <div className="wb-tools">
      {view.phase === "pick" ? (
        <button type="button" className="wb-mini" disabled={busy} onClick={() => act({ action: "go" })}>
          Go now
        </button>
      ) : null}
      {view.phase === "won" ? (
        <button type="button" className="wb-mini wb-mini-go" disabled={busy} onClick={() => act({ action: "restart" })}>
          Race again
        </button>
      ) : null}
      <details className="wb-more">
        <summary>Host tools</summary>
        <div className="wb-more-body">
          <ul className="wb-hostlist">
            {view.players.map((p) => (
              <li key={p.id}>
                <span className="wb-hostlist-name">{p.name}</span>
                {confirm === p.id ? (
                  <span className="wb-confirm">
                    Remove?
                    <button type="button" className="wb-mini wb-mini-warn" disabled={busy} onClick={() => act({ action: "remove", playerId: p.id })}>
                      Yes
                    </button>
                    <button type="button" className="wb-mini" onClick={() => setConfirm(null)}>
                      No
                    </button>
                  </span>
                ) : (
                  <button type="button" className="wb-mini" onClick={() => setConfirm(p.id)}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          {confirm === "restart" || confirm === "clear" ? (
            <span className="wb-confirm">
              {confirm === "restart" ? "Everyone back to the start?" : "Remove everyone?"}
              <button type="button" className="wb-mini wb-mini-warn" disabled={busy} onClick={() => act({ action: confirm })}>
                Yes
              </button>
              <button type="button" className="wb-mini" onClick={() => setConfirm(null)}>
                No
              </button>
            </span>
          ) : (
            <span className="wb-row">
              <button type="button" className="wb-mini" onClick={() => setConfirm("restart")}>
                Restart race
              </button>
              <button type="button" className="wb-mini wb-mini-warn" onClick={() => setConfirm("clear")}>
                Clear everyone
              </button>
            </span>
          )}
        </div>
      </details>
    </div>
  );
}

/** Copies the player link, so the host can paste it into the Webex chat. */
function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard
      ?.writeText(`${window.location.protocol}//${link}`)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => setCopied(false));
  };
  return (
    <button type="button" className="wb-copy-btn" onClick={copy}>
      {copied ? "Copied!" : "Copy link"}
    </button>
  );
}

function LegendIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="-26 -18 52 36" width="34" height="24" aria-hidden="true">
      {children}
    </svg>
  );
}

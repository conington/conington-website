"use client";

import { type ReactNode, useState, useSyncExternalStore } from "react";

import { RULE_LINE } from "@/lib/winter-board/board";
import { type BoardView, type TestWhat } from "@/lib/winter-board/logic";
import { postJson, useHydrated } from "./client";
import { Spotlight } from "./spotlight";
import { JokeLine, NewsFeed, RaceOver } from "./hud";
import { Coal, ElfThief, Hazard, Present, ShortcutIcon, SnowballIcon, TrackSvg, Trap } from "./track";
import { Leaders, RaceBanner } from "./host-overlays";
import { setMuted, unlockSound, useHostSounds, useMuted } from "./host-sound";
import { useLowFx } from "./low-fx";
import { sleighKartLobbyEmptyLine, type PlayGame } from "@/lib/winter-play/play";
import { usePlay } from "../use-play";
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
  const { play } = usePlay();
  const active = play?.active ?? null;
  const { view, error, setError, apply } = useBoard(null, hydrated, true);
  const now = useServerNow(view);
  const joinLink = useJoinLink();
  const [busy, setBusy] = useState(false);
  const lowFx = useLowFx();
  const muted = useMuted();
  const testMode = useTestFlag();
  useHostSounds(view, now);

  const act = (body: HostBody) => {
    if (busy) return;
    // Browsers only allow sound after a click: Start (or Go now) is that click.
    if (body.action === "start" || body.action === "go" || body.action === "restart") unlockSound();
    setBusy(true);
    setError(null);
    void postJson<BoardView>("/api/winter-board/host", body)
      .then((next) => apply(next, true))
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

  const winner = view.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;

  return (
    <main className={`wb-host${lowFx ? " wb-lowfx" : ""}`} data-lowfx={lowFx ? "1" : "0"}>
      <div className="wb-sidebar">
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
      <Rotation view={view} />
      <NewsFeed items={view.feed ?? []} now={now} />
      <JokeLine view={view} />
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      <HostTools view={view} busy={busy} act={act} />
      {testMode ? <TestPanel view={view} onError={setError} onView={(next) => apply(next, true)} /> : null}
      </div>
      <div className="wb-stage">
        <TrackSvg view={view} now={now} className="wb-track-host" />
        <Spotlight view={view} now={now} place="host" />
        {view.phase !== "won" ? <Leaders view={view} /> : null}
        <RaceBanner view={view} now={now} />
        {view.phase === "lobby" ? <Lobby view={view} busy={busy} active={active} onStart={() => act({ action: "start" })} onReset={() => act({ action: "clear" })} /> : null}
        {view.phase === "won" ? <RaceOver view={view} /> : null}
      </div>
      <div className="wb-ruleline">
        <p>{RULE_LINE}</p>
        <ul className="wb-legend" aria-label="What's on the road">
          <li><LegendIcon><Hazard kind="ice" x={0} y={0} /></LegendIcon>Ice</li>
          <li><LegendIcon><Hazard kind="drift" x={0} y={0} /></LegendIcon>Snowdrift</li>
          <li><LegendIcon><Present x={0} y={0} /></LegendIcon>Present</li>
          <li><LegendIcon><ShortcutIcon x={0} y={0} /></LegendIcon>Shortcut</li>
          <li><LegendIcon><Coal x={0} y={0} /></LegendIcon>Coal</li>
          <li><LegendIcon><Trap x={0} y={0} /></LegendIcon>Trap</li>
          <li><LegendIcon><SnowballIcon x={0} y={0} /></LegendIcon>Snowball</li>
          <li><LegendIcon><ElfThief x={0} y={0} /></LegendIcon>Elf thief</li>
        </ul>
      </div>
    </main>
  );
}

function Status({ view, now, winnerName }: { view: BoardView; now: number; winnerName: string | null }) {
  if (view.phase === "lobby") {
    return <p className="wb-status">{view.players.length === 1 ? "1 racer" : `${view.players.length} racers`} at the start line</p>;
  }
  if (view.phase === "won") return <p className="wb-status is-won">{winnerName ? `${winnerName} wins! Merry Christmas!` : "Race over! Merry Christmas!"}</p>;
  const left = view.roundEndsAt ? Math.max(0, Math.ceil((view.roundEndsAt - now) / 1000)) : null;
  return (
    <p className={`wb-status${view.finalLap ? " is-final" : ""}`}>
      <span className="wb-round">{view.finalLap ? "Final lap" : `Round ${view.round}`}</span>
      {left != null ? (
        <span className={`wb-timer${left <= 3 ? " is-low" : ""}`} aria-label={`Auto-roll in ${left} seconds`}>
          <span className="wb-timer-label">Auto-roll</span>
          <span className="wb-timer-num">{left}</span>
        </span>
      ) : null}
    </p>
  );
}

function Rotation({ view }: { view: BoardView }) {
  if (view.phase === "lobby" || view.phase === "won") return null;
  return (
    <div className="wb-rotation" aria-live="polite">
      <section className="wb-now-rolling">
        <h2>Now rolling</h2>
        <ul>
          {view.rolling.map((p) => (
            <li key={p.id} className={p.rolled ? "is-rolled" : undefined}>
              <span className="wb-rot-name">{p.name}</span>
              {p.finished ? <span className="wb-rot-note">finished</span> : p.rolled && p.roll ? <span className="wb-rot-note">rolled {p.roll}</span> : <span className="wb-rot-note">rolling</span>}
            </li>
          ))}
        </ul>
      </section>
      <section className="wb-up-next">
        <h2>Up next</h2>
        {view.upNext.length ? (
          <ul>
            {view.upNext.map((p) => (
              <li key={p.id}>
                <span className="wb-rot-name">{p.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="wb-rot-empty">{view.racingGroupCount <= 1 ? "Everyone rolls each turn." : "Last group this time around."}</p>
        )}
      </section>
    </div>
  );
}

function Lobby({ view, busy, active, onStart, onReset }: { view: BoardView; busy: boolean; active: PlayGame | null; onStart: () => void; onReset: () => void }) {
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
        <p className="wb-lobby-line">{sleighKartLobbyEmptyLine(active)}</p>
      )}
      <div className="wb-lobby-actions">
        <button type="button" className="wb-btn wb-btn-go" disabled={busy || view.players.length === 0 || (active != null && active !== "board")} onClick={onStart}>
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

const noSubscribe = () => () => {};
/** `?test=snowball` (or any `?test=`) on the host link shows the test buttons. The API decides if they do anything. */
function useTestFlag(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).has("test"),
    () => false,
  );
}

const TESTS: { what: TestWhat; label: string }[] = [
  { what: "present", label: "Present" },
  { what: "gift", label: "Gift item" },
  { what: "hazard", label: "Hazard" },
  { what: "shortcut", label: "Shortcut" },
  { what: "bump", label: "Bump" },
  { what: "finish", label: "Finish" },
  { what: "snowball", label: "Snowball" },
  { what: "trap", label: "Trap" },
  { what: "elf", label: "Elf thief" },
  { what: "joke", label: "Dad joke" },
  { what: "throw", label: "Throw" },
];

/** Preview-only: drop a snowball (its driver gets DUCK!) or start a surprise event, on demand. */
function TestPanel({ view, onError, onView }: { view: BoardView; onError: (message: string | null) => void; onView: (next: BoardView) => void }) {
  const [targetId, setTargetId] = useState("");
  const send = (what: TestWhat) => {
    onError(null);
    void postJson<BoardView>("/api/winter-board/test", { what, targetId: targetId || undefined })
      .then(onView)
      .catch((err: unknown) => onError(err instanceof Error ? err.message : "That test didn't work."));
  };
  return (
    <div className="wb-test" data-testid="wb-test">
      <p className="wb-test-title">Test mode (previews only)</p>
      <label className="wb-test-target">
        Aim at{" "}
        <select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
          <option value="">anyone</option>
          {view.players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="wb-test-btns">
        {TESTS.map((t) => (
          <button key={t.what} type="button" className="wb-mini" disabled={view.phase === "lobby" || view.phase === "won"} data-test={t.what} onClick={() => send(t.what)}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
